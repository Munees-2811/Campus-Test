const crypto = require('crypto');
const supabase = require('../config/supabaseClient');
const { generateScorecardPdf, generateMeritCertificatePdf } = require('../services/pdfService');

const getResultContext = async (resultId) => {
  const { data, error } = await supabase
    .from('results')
    .select('*, tests!test_id(id, title, questions), profiles!student_id(id, name)')
    .eq('id', resultId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
};

const ensureAccess = (req, result) => {
  if (!result) return false;
  return req.user.role === 'admin' || result.student_id === req.user.id;
};

const getStudentAcademicInfo = async (studentId) => {
  const { data } = await supabase.from('activity_logs').select('metadata')
    .eq('entity_id', studentId).eq('action', 'student_updated')
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return {
    studentId: data?.metadata?.rollNumber || studentId,
    department: data?.metadata?.department || 'Department not provided'
  };
};

const getVerificationUrl = (code) => `${(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')}/verify/${code}`;
const makeCode = (type) => `CT-${type === 'scorecard' ? 'SC' : 'MR'}-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const issueCertificate = async ({ result, type, rank, percentage }) => {
  const { data, error } = await supabase.from('certificates').upsert({
    verification_code: makeCode(type), user_id: result.student_id, test_id: result.test_id,
    result_id: result.id, certificate_type: type, rank: rank || null,
    score_percentage: percentage
  }, { onConflict: 'result_id,certificate_type', ignoreDuplicates: true })
    .select('*').maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return data;
  const existing = await supabase.from('certificates').select('*').eq('result_id', result.id).eq('certificate_type', type).single();
  if (existing.error) throw new Error(existing.error.message);
  return existing.data;
};

const getSectionName = (type) => {
  if (type === 'coding') return 'Coding Arena';
  if (type === 'debugging') return 'Debugging Arena';
  if (type === 'sql') return 'SQL Arena';
  return 'Technical MCQs';
};

const calculateBreakdown = (result, questions) => {
  const breakdown = {};
  const answersByIndex = new Map((result.answers || []).map((answer) => [
    answer.originalIndex ?? answer.questionIndex,
    answer
  ]));

  (questions || []).forEach((question, index) => {
    const answer = answersByIndex.get(index);
    const name = getSectionName(question.type || answer?.type || 'multiple_choice');
    if (!breakdown[name]) breakdown[name] = { score: 0, totalMarks: 0, accuracy: 0 };
    const section = breakdown[name];
    const marks = Number(question.marks) || 1;
    section.totalMarks += marks;
    if (answer) {
      const awarded = answer.marksAwarded !== undefined
        ? Number(answer.marksAwarded)
        : (answer.isCorrect ? marks : 0);
      section.score += awarded;
    }
  });

  Object.values(breakdown).forEach((section) => {
    section.accuracy = section.totalMarks > 0
      ? Math.min(100, Math.max(0, section.score / section.totalMarks * 100))
      : 0;
  });
  return breakdown;
};

const getResultRank = async (result) => {
  const { data: peers, error } = await supabase.from('results')
    .select('id, score, total_marks').eq('test_id', result.test_id);
  if (error) throw new Error(error.message);
  const ranked = (peers || []).filter((peer) => Number(peer.total_marks) > 0)
    .sort((a, b) => (b.score / b.total_marks) - (a.score / a.total_marks));
  const index = ranked.findIndex((peer) => peer.id === result.id);
  if (index < 0) return null;
  const currentPercentage = ranked[index].score / ranked[index].total_marks;
  const firstTie = ranked.findIndex((peer) => (peer.score / peer.total_marks) === currentPercentage);
  return firstTie + 1;
};

const getAttemptTelemetry = async (result) => {
  const { data, error } = await supabase.from('attempts')
    .select('violation_count, session_anomalies')
    .eq('student_id', result.student_id).eq('test_id', result.test_id)
    .lte('created_at', result.created_at)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  const tabSwitches = Number(result.tab_switches) || 0;
  const violations = Number(data?.violation_count) || 0;
  return {
    tabSwitches,
    fullscreenExits: Math.max(0, violations - tabSwitches),
    sessionAnomalies: Number(data?.session_anomalies) || 0
  };
};

const streamPdf = (res, doc, filename) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);
  doc.end();
};

const downloadScorecard = async (req, res, next) => {
  try {
    const result = await getResultContext(req.params.resultId);
    if (!ensureAccess(req, result)) return res.status(result ? 403 : 404).json({ success: false, message: result ? 'Access denied.' : 'Result not found.' });
    const percentage = Math.round((result.score / (result.total_marks || 1)) * 10000) / 100;
    const [academicInfo, rank, telemetry] = await Promise.all([
      getStudentAcademicInfo(result.student_id), getResultRank(result), getAttemptTelemetry(result)
    ]);
    const certificate = await issueCertificate({ result, type: 'scorecard', rank, percentage });
    const doc = await generateScorecardPdf({
      studentName: result.profiles?.name || 'Student', studentId: academicInfo.studentId,
      department: academicInfo.department,
      testTitle: result.tests?.title || 'Assessment', issuedAt: certificate.issued_at,
      score: result.score, totalMarks: result.total_marks, scorePercentage: percentage,
      passed: result.passed, rank, ...telemetry, isLateSubmission: !!result.is_late_submission,
      breakdown: calculateBreakdown(result, result.tests?.questions || []),
      verificationCode: certificate.verification_code, verificationUrl: getVerificationUrl(certificate.verification_code)
    });
    streamPdf(res, doc, `campustest-scorecard-${result.id}.pdf`);
  } catch (error) { next(error); }
};

const downloadMeritCertificate = async (req, res, next) => {
  try {
    const result = await getResultContext(req.params.resultId);
    if (!ensureAccess(req, result)) return res.status(result ? 403 : 404).json({ success: false, message: result ? 'Access denied.' : 'Result not found.' });
    const percentage = Math.round((result.score / (result.total_marks || 1)) * 10000) / 100;
    if (!result.passed) return res.status(403).json({ success: false, message: 'Merit certificates are available to students who passed.' });
    const { data: peers, error } = await supabase.from('results').select('id, score, total_marks, passed').eq('test_id', result.test_id).eq('passed', true);
    if (error) throw new Error(error.message);
    const ranked = (peers || []).filter((peer) => Number(peer.total_marks) > 0).sort((a, b) => (b.score / b.total_marks) - (a.score / a.total_marks));
    const rank = ranked.findIndex((peer) => peer.id === result.id) + 1;
    if (rank === 0 || (rank > 3 && percentage < 85)) return res.status(403).json({ success: false, message: 'This result does not meet the merit certificate criteria.' });
    const certificate = await issueCertificate({ result, type: 'merit', rank, percentage });
    const doc = await generateMeritCertificatePdf({
      studentName: result.profiles?.name || 'Student', studentId: (await getStudentAcademicInfo(result.student_id)).studentId,
      testTitle: result.tests?.title || 'Assessment',
      rank: certificate.rank, scorePercentage: percentage, issuedAt: certificate.issued_at,
      verificationCode: certificate.verification_code, verificationUrl: getVerificationUrl(certificate.verification_code)
    });
    streamPdf(res, doc, `campustest-merit-${result.id}.pdf`);
  } catch (error) { next(error); }
};

const verifyCertificate = async (req, res, next) => {
  try {
    const { data: certificate, error } = await supabase.from('certificates')
      .select('verification_code, certificate_type, rank, score_percentage, issued_at, profiles!user_id(name), tests!test_id(title)')
      .eq('verification_code', String(req.params.code).toUpperCase()).maybeSingle();
    if (error) throw new Error(error.message);
    if (!certificate) return res.status(404).json({ success: false, verified: false, message: 'Credential not found.' });
    return res.json({ success: true, verified: true, certificate: {
      type: certificate.certificate_type, verificationCode: certificate.verification_code,
      studentName: certificate.profiles?.name || 'Student', testTitle: certificate.tests?.title || 'Assessment',
      scorePercentage: Number(certificate.score_percentage), rank: certificate.rank,
      issuedAt: certificate.issued_at
    } });
  } catch (error) { next(error); }
};

module.exports = { downloadScorecard, downloadMeritCertificate, verifyCertificate };
