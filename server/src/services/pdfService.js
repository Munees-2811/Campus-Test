const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

const BRAND = '#164e8a';

const createPdf = (landscape = false) => new PDFDocument({
  size: 'A4',
  layout: landscape ? 'landscape' : 'portrait',
  margins: { top: 48, bottom: 48, left: 52, right: 52 }
});

const addHeader = (doc, subtitle) => {
  doc.font('Helvetica-Bold').fontSize(24).fillColor(BRAND).text('CampusTest', { align: 'center' });
  doc.moveDown(0.3).font('Helvetica').fontSize(11).fillColor('#475569').text(subtitle, { align: 'center' });
  doc.moveDown(1.5);
};

const generateScorecardPdf = async (data) => {
  const doc = createPdf();
  const navy = '#203d86';
  const blue = '#2f6dcc';
  const ink = '#172033';
  const muted = '#647184';
  const pageWidth = 595.28;

  doc.rect(0, 0, pageWidth, 104).fill(navy);
  doc.path('M 34 53 L 50 44 L 66 53 L 50 62 Z').fill('#ffffff');
  doc.path('M 40 59 L 50 65 L 60 59 L 60 64 L 50 70 L 40 64 Z').fill(blue);
  doc.path('M 39 65 L 39 74 L 50 79 L 61 74 L 61 65').lineWidth(2).strokeColor('#ffffff').stroke();
  doc.moveTo(50, 69).lineTo(50, 78).lineWidth(1.5).strokeColor('#7fb3ff').stroke();
  doc.moveTo(66, 53).lineTo(69, 69).lineWidth(1.3).strokeColor('#7fb3ff').stroke();
  doc.font('Helvetica-Bold').fontSize(21).fillColor('#ffffff').text('CAMPUSTEST', 80, 30);
  doc.font('Helvetica').fontSize(10).fillColor('#a8ccff').text('ONLINE ASSESSMENT & CODING PROCTORING PLATFORM', 80, 58);
  doc.font('Helvetica-Bold').fontSize(15).fillColor('#ffffff').text('OFFICIAL SCORECARD', 350, 42, { width: 210, align: 'right' });

  const cardX = 34;
  const cardWidth = 527;
  doc.roundedRect(cardX, 124, cardWidth, 128, 8).lineWidth(0.8).fillAndStroke('#fbfcfe', '#d6dde7');
  const field = (label, value, x, y, width = 220) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text(label.toUpperCase(), x, y, { width });
    doc.font('Helvetica').fontSize(11).fillColor(ink).text(value || 'Not provided', x, y + 16, { width, height: 31, ellipsis: true });
  };
  field('Candidate name', data.studentName, 50, 143);
  field('Register / Roll No', data.studentId, 314, 143);
  field('Assessment title', data.testTitle, 50, 198);
  field('Date & department', `${new Date(data.issuedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} · ${data.department || 'Department not provided'}`, 314, 198, 230);

  const metricsY = 276;
  const metricWidth = 166;
  const metricGap = 14;
  const metrics = [
    { x: 34, label: 'TOTAL SCORE', value: `${data.score} / ${data.totalMarks}`, background: '#eff6ff', border: '#bfd7f3', color: '#2852b5' },
    { x: 34 + metricWidth + metricGap, label: 'PERCENTAGE & RANK', value: `${Number(data.scorePercentage).toFixed(1)}%${data.rank ? ` (#${data.rank})` : ''}`, background: '#f8fafc', border: '#d8e0e9', color: ink },
    { x: 34 + (metricWidth + metricGap) * 2, label: 'OUTCOME', value: data.passed ? 'PASSED' : 'FAILED', background: data.passed ? '#effbf4' : '#fff1f2', border: data.passed ? '#bde8ce' : '#fecdd3', color: data.passed ? '#21804a' : '#bd3548' }
  ];
  metrics.forEach((metric) => {
    doc.roundedRect(metric.x, metricsY, metricWidth, 72, 8).lineWidth(0.8).fillAndStroke(metric.background, metric.border);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text(metric.label, metric.x + 7, metricsY + 15, { width: metricWidth - 14, align: 'center' });
    doc.font('Helvetica-Bold').fontSize(17).fillColor(metric.color).text(metric.value, metric.x + 6, metricsY + 37, { width: metricWidth - 12, align: 'center', height: 24, ellipsis: true });
  });

  doc.font('Helvetica-Bold').fontSize(13).fillColor(ink).text('SECTION-WISE PERFORMANCE BREAKDOWN', 34, 376);
  const tableX = 34;
  const tableY = 400;
  const columnWidths = [224, 174, 129];
  const headers = ['Assessment Section', 'Marks Scored', 'Accuracy'];
  let columnX = tableX;
  headers.forEach((header, index) => {
    doc.rect(columnX, tableY, columnWidths[index], 32).fill(navy);
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#ffffff').text(header, columnX + (index === 0 ? 10 : 4), tableY + 11, { width: columnWidths[index] - (index === 0 ? 14 : 8), align: index === 0 ? 'left' : 'center' });
    columnX += columnWidths[index];
  });
  const sections = Object.entries(data.breakdown || {});
  const rows = sections.length ? sections : [['Assessment Questions', { score: data.score, totalMarks: data.totalMarks, accuracy: data.scorePercentage }]];
  rows.forEach(([label, stats], rowIndex) => {
    const y = tableY + 32 + rowIndex * 29;
    const background = rowIndex % 2 === 0 ? '#ffffff' : '#f8fafc';
    let x = tableX;
    columnWidths.forEach((width) => {
      doc.rect(x, y, width, 29).lineWidth(0.5).fillAndStroke(background, '#d8dee8');
      x += width;
    });
    const scoreText = `${formatScore(stats.score)} / ${formatScore(stats.totalMarks)}`;
    const accuracyText = `${Number(stats.accuracy).toFixed(1)}%`;
    doc.font('Helvetica').fontSize(10).fillColor(ink).text(label, tableX + 10, y + 9, { width: columnWidths[0] - 18, height: 14, ellipsis: true });
    doc.text(scoreText, tableX + columnWidths[0], y + 9, { width: columnWidths[1], align: 'center' });
    doc.text(accuracyText, tableX + columnWidths[0] + columnWidths[1], y + 9, { width: columnWidths[2], align: 'center' });
  });

  const telemetryHeadingY = tableY + 32 + rows.length * 29 + 24;
  doc.font('Helvetica-Bold').fontSize(13).fillColor(ink).text('PROCTORING & INTEGRITY TELEMETRY', 34, telemetryHeadingY);
  const telemetryY = telemetryHeadingY + 25;
  doc.roundedRect(34, telemetryY, cardWidth, 96, 8).lineWidth(0.8).fillAndStroke('#fbfcfe', '#d6dde7');
  const telemetryRows = [
    `Tab-Switch Warnings Recorded: ${data.tabSwitches} / 3`,
    `Full-Screen Exit Violations: ${data.fullscreenExits} / 3`,
    `Submission Method: ${data.isLateSubmission ? 'Late Submission' : 'On-Time Submit'}`
  ];
  telemetryRows.forEach((line, index) => {
    doc.font('Helvetica').fontSize(10).fillColor(ink).text(`•  ${line}`, 50, telemetryY + 19 + index * 22, { width: 340 });
  });
  const cleanSession = !data.tabSwitches && !data.fullscreenExits && !data.sessionAnomalies && !data.isLateSubmission;
  doc.roundedRect(396, telemetryY + 39, 145, 25, 12).fill(cleanSession ? '#dcfce7' : '#fff7ed');
  doc.font('Helvetica-Bold').fontSize(8).fillColor(cleanSession ? '#267345' : '#a65316')
    .text(cleanSession ? 'VERIFIED CLEAN SESSION' : 'REVIEW TELEMETRY', 396, telemetryY + 47, { width: 145, align: 'center' });

  doc.moveTo(34, 756).lineTo(561, 756).lineWidth(0.7).strokeColor('#d6dde7').stroke();
  const qr = await QRCode.toBuffer(data.verificationUrl, { width: 140, margin: 1 });
  doc.image(qr, 35, 770, { width: 42, height: 42 });
  doc.font('Helvetica').fontSize(8).fillColor('#334155').text(`Scorecard Credential ID: ${data.verificationCode}`, 88, 770, { width: 465 });
  doc.text(`Verify authenticity online: ${data.verificationUrl}`, 88, 785, { width: 465, height: 12, ellipsis: true });
  doc.text('This is a system-generated official report from CampusTest. Unauthorized alteration invalidates this document.', 88, 800, { width: 465, height: 24, ellipsis: true });
  return doc;
};

const formatScore = (value) => Number.isInteger(Number(value)) ? String(Number(value)) : Number(value).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');

const drawCampusTestLogo = (doc, x, y) => {
  const navy = '#243f8f';
  const blue = '#2874df';
  // Graduation cap mark.
  doc.path(`M ${x} ${y + 16} L ${x + 20} ${y + 5} L ${x + 40} ${y + 16} L ${x + 20} ${y + 27} Z`).fill(navy);
  doc.path(`M ${x + 9} ${y + 22} L ${x + 20} ${y + 29} L ${x + 31} ${y + 22} L ${x + 31} ${y + 28} L ${x + 20} ${y + 35} L ${x + 9} ${y + 28} Z`).fill(blue);
  // Open book and tassel details.
  doc.path(`M ${x + 7} ${y + 32} L ${x + 7} ${y + 43} L ${x + 20} ${y + 49} L ${x + 33} ${y + 43} L ${x + 33} ${y + 32}`)
    .lineWidth(3).strokeColor(navy).stroke();
  doc.moveTo(x + 20, y + 35).lineTo(x + 20, y + 48).lineWidth(2).strokeColor(blue).stroke();
  doc.moveTo(x + 39, y + 17).lineTo(x + 43, y + 39).lineWidth(1.7).strokeColor(blue).stroke();
  doc.moveTo(x + 40, y + 18).lineTo(x + 46, y + 19).lineWidth(1.7).strokeColor(blue).stroke();
  doc.moveTo(x + 43, y + 39).lineTo(x + 40, y + 43).lineTo(x + 46, y + 43).lineWidth(2).strokeColor(blue).stroke();

  doc.font('Helvetica-Bold').fontSize(23).fillColor(navy).text('Campus', x + 55, y + 6, { continued: true });
  doc.fillColor(blue).text('Test');
  doc.font('Helvetica').fontSize(8.2).fillColor('#64748b')
    .text('CAMPUS ASSESSMENT & CODING PLATFORM', x + 57, y + 33, { width: 270 });
};

const generateMeritCertificatePdf = async (data) => {
  const doc = createPdf(true);
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const navy = '#18366f';
  const blue = '#4d83c2';

  doc.rect(0, 0, pageWidth, pageHeight).fill('#fbfdff');
  doc.rect(25, 24, 792, 547).lineWidth(3.5).strokeColor(navy).stroke();
  doc.rect(35, 34, 772, 527).lineWidth(1.4).strokeColor(blue).stroke();
  // Short corner strokes echo the restrained ornamental frame in the reference.
  [[48, 48, 1, 1], [794, 48, -1, 1], [48, 547, 1, -1], [794, 547, -1, -1]].forEach(([x, y, sx, sy]) => {
    doc.moveTo(x, y + sy * 30).lineTo(x, y).lineTo(x + sx * 30, y).lineWidth(1.5).strokeColor(blue).stroke();
    doc.moveTo(x + sx * 8, y + sy * 22).lineTo(x + sx * 8, y + sy * 8).lineTo(x + sx * 22, y + sy * 8).lineWidth(0.8).strokeColor(blue).stroke();
  });

  drawCampusTestLogo(doc, 66, 48);
  doc.font('Helvetica').fontSize(15).fillColor('#64748b').text('CAMPUS ASSESSMENT CELL', 490, 73, { width: 280, align: 'right' });

  doc.font('Helvetica-Bold').fontSize(31).fillColor('#101827').text('CERTIFICATE OF MERIT', 80, 145, { width: 682, align: 'center' });
  doc.moveTo(365, 190).lineTo(410, 190).lineTo(420, 183).lineTo(430, 190).lineTo(476, 190).lineWidth(1.5).strokeColor(blue).stroke();
  doc.font('Helvetica').fontSize(14).fillColor('#475569').text('This certificate is proudly awarded to', 90, 218, { width: 662, align: 'center' });
  doc.font('Helvetica-Bold').fontSize(29).fillColor(navy).text(data.studentName, 75, 250, { width: 692, align: 'center', height: 42, ellipsis: true });
  doc.font('Helvetica').fontSize(13).fillColor('#64748b').text(`Register / Roll No: ${data.studentId || 'Not provided'}`, 90, 291, { width: 662, align: 'center', height: 18, ellipsis: true });

  const achievement = data.rank
    ? `for demonstrating exemplary analytical and problem-solving skills by securing Rank #${data.rank} with a score of ${data.scorePercentage}% in`
    : `for demonstrating exemplary analytical and problem-solving skills with a score of ${data.scorePercentage}% in`;
  doc.font('Helvetica').fontSize(14).fillColor('#334155').text(achievement, 110, 329, { width: 622, align: 'center', height: 42, ellipsis: true });
  doc.font('Helvetica-Bold').fontSize(16).fillColor('#17243a').text(`"${data.testTitle}"`, 90, 373, { width: 662, align: 'center', height: 23, ellipsis: true });
  doc.font('Helvetica').fontSize(11).fillColor('#475569').text(`Issued on ${new Date(data.issuedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, 90, 405, { width: 662, align: 'center' });

  const qr = await QRCode.toBuffer(data.verificationUrl, { width: 150, margin: 1 });
  doc.image(qr, 67, 443, { width: 67, height: 67 });
  doc.font('Helvetica').fontSize(8).fillColor('#475569').text(`Credential ID: ${data.verificationCode}`, 67, 518, { width: 300 });
  doc.fontSize(8).text(`Verify at: ${data.verificationUrl}`, 67, 532, { width: 350, height: 16, ellipsis: true });

  doc.moveTo(475, 523).lineTo(595, 523).lineWidth(0.8).strokeColor('#64748b').stroke();
  doc.moveTo(635, 523).lineTo(760, 523).lineWidth(0.8).strokeColor('#64748b').stroke();
  doc.font('Helvetica').fontSize(9).fillColor('#17243a').text('Examination Controller', 465, 529, { width: 140, align: 'center' });
  doc.text('Head of Training & Placement', 625, 529, { width: 145, align: 'center' });
  return doc;
};

module.exports = { generateScorecardPdf, generateMeritCertificatePdf };
