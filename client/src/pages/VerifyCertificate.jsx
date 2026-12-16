import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, CircleAlert, LoaderCircle } from 'lucide-react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import studentService from '../services/studentService';
import CampusTestLogo from '../components/common/CampusTestLogo';

const VerifyCertificate = () => {
  const { code } = useParams();
  const [credential, setCredential] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    studentService.verifyCertificate(code)
      .then((response) => { if (active && response.verified) setCredential(response.certificate); })
      .catch((requestError) => { if (active) setError(requestError.message || 'Credential could not be verified.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [code]);

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-navy-950 flex items-center justify-center p-4">
      <Card className="w-full max-w-xl p-8 border-slate-200 dark:border-navy-800 shadow-lg">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-10 text-slate-500"><LoaderCircle className="w-5 h-5 animate-spin" /> Verifying credential…</div>
        ) : credential ? (
          <div className="text-center space-y-5">
            <BadgeCheck className="w-14 h-14 text-emerald-600 mx-auto" />
            <div><h1 className="text-2xl font-bold text-slate-900 dark:text-white">Verified Credential</h1><p className="text-sm text-emerald-700 mt-1">This CampusTest credential is authentic.</p></div>
            <div className="text-left rounded-xl bg-slate-50 dark:bg-navy-900 p-5 space-y-3 text-sm">
              <p><span className="text-slate-500">Student</span><br /><strong>{credential.studentName}</strong></p>
              <p><span className="text-slate-500">Assessment</span><br /><strong>{credential.testTitle}</strong></p>
              <p><span className="text-slate-500">Credential</span><br /><strong>{credential.type === 'merit' ? 'Merit certificate' : 'Official scorecard'}</strong></p>
              <p><span className="text-slate-500">Score</span><br /><strong>{credential.scorePercentage}%</strong></p>
              {credential.rank && <p><span className="text-slate-500">Rank</span><br /><strong>#{credential.rank}</strong></p>}
              <p><span className="text-slate-500">Issued</span><br /><strong>{new Date(credential.issuedAt).toLocaleDateString()}</strong></p>
              <p className="font-mono text-xs text-slate-500">ID {credential.verificationCode}</p>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-4 py-8"><CircleAlert className="w-12 h-12 text-rose-500 mx-auto" /><h1 className="text-2xl font-bold text-slate-900 dark:text-white">Credential Not Verified</h1><p className="text-sm text-slate-500">{error || 'This verification code was not found.'}</p></div>
        )}
        <Link to="/login" className="flex justify-center mt-6"><Button variant="outline"><CampusTestLogo compact /></Button></Link>
      </Card>
    </main>
  );
};

export default VerifyCertificate;
