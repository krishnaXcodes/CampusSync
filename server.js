// ========================================
// School Management System - Server Entry
// ========================================
const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const dns = require('dns');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

// Force Node.js to use Google DNS (fixes MongoDB Atlas SRV lookup)
dns.setServers(['8.8.8.8', '8.8.4.4']);

// Connect to MongoDB
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from public folder
app.use(express.static(path.join(__dirname, 'public')));

// ========================================
// API Routes
// ========================================
const auth = require('./middleware/auth');
const schoolFilter = require('./middleware/schoolFilter');

app.use('/api/auth', require('./routes/auth'));
app.use('/api/school', require('./routes/school'));
app.use('/api/notices', auth, schoolFilter, require('./routes/notices'));
app.use('/api/students', auth, schoolFilter, require('./routes/students'));
app.use('/api/teachers', auth, schoolFilter, require('./routes/teachers'));
app.use('/api/accountants', auth, schoolFilter, require('./routes/accountants'));
app.use('/api/attendance', auth, schoolFilter, require('./routes/attendance'));
app.use('/api/fees', auth, schoolFilter, require('./routes/fees'));
app.use('/api/results', auth, schoolFilter, require('./routes/results'));
app.use('/api/dashboard', auth, schoolFilter, require('./routes/dashboard'));
app.use('/api/homework', auth, schoolFilter, require('./routes/homework'));
app.use('/super-admin/api', require('./routes/superAdmin'));

// ========================================
// PDF Receipt Generation Endpoint
// ========================================
const PDFDocument = require('pdfkit');
const Fee = require('./models/Fee');
const Student = require('./models/Student');
const School = require('./models/School');

app.get('/api/fees/receipt/:feeId', auth, schoolFilter, async (req, res) => {
    try {
        const fee = await Fee.findOne({
            _id: req.params.feeId,
            schoolId: req.schoolId
        }).populate('student');
        if (!fee) return res.status(404).json({ msg: 'Fee record not found' });

        const school = await School.findById(req.schoolId);

        const doc = new PDFDocument({
            margin: 0,
            size: 'A4',
            info: { Title: 'Fee Receipt — Vidya HMS' }
        });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition',
            `attachment; filename="VidyaHMS-Receipt-${fee._id.toString().slice(-8).toUpperCase()}.pdf"`
        );
        doc.pipe(res);

        const W = 595.28;  // A4 width in points
        const H = 841.89; // A4 height in points
        const PURPLE = '#4C3BCF';
        const DARK = '#1E1B4B';
        const LIGHT = '#F0EEFF';
        const GRAY = '#6B7280';
        const WHITE = '#FFFFFF';
        const GREEN = '#16A34A';

        // ─── HEADER BAND ─────────────────────────────────
        // Dark purple top band
        doc.rect(0, 0, W, 130).fill(DARK);

        // Decorative circles for depth
        doc.circle(W - 60, -20, 100).fill('#2D2A6E').stroke();
        doc.circle(W - 30, 130, 60).fill('#2D2A6E').stroke();
        doc.circle(50, 140, 70).fill('#2D2A6E').stroke();

        // School logo circle placeholder
        doc.circle(70, 65, 35)
            .fill(PURPLE);
        doc.fontSize(22)
            .fillColor(WHITE)
            .font('Helvetica-Bold')
            .text('🏫', 52, 50, { width: 40, align: 'center' });

        // School Name
        doc.fontSize(20)
            .fillColor(WHITE)
            .font('Helvetica-Bold')
            .text(
                school ? school.schoolName.toUpperCase() : 'SCHOOL NAME',
                115, 30, { width: 380 }
            );

        // School address & contact
        doc.fontSize(9)
            .fillColor('rgba(255,255,255,0.7)')
            .font('Helvetica')
            .text(
                school ? school.schoolAddress : 'School Address',
                115, 58, { width: 380 }
            );
        doc.text(
            `Phone: ${school?.schoolPhone || 'N/A'}   |   Email: ${school?.schoolEmail || 'N/A'}`,
            115, 72, { width: 380 }
        );

        // "VIDYA HMS" small branding on right
        doc.fontSize(8)
            .fillColor('rgba(255,255,255,0.4)')
            .font('Helvetica-Bold')
            .text('POWERED BY VIDYA HMS', W - 180, 112, { width: 160, align: 'right' });

        // ─── RECEIPT TITLE BAND ───────────────────────────
        doc.rect(0, 130, W, 44).fill(PURPLE);

        doc.fontSize(16)
            .fillColor(WHITE)
            .font('Helvetica-Bold')
            .text('FEE PAYMENT RECEIPT', 0, 143, { width: W, align: 'center' });

        // ─── RECEIPT META (No & Date) ─────────────────────
        const receiptNo = fee._id.toString().slice(-8).toUpperCase();
        const issueDate = new Date(fee.paidDate || fee.createdAt)
            .toLocaleDateString('en-IN', {
                day: '2-digit', month: 'long', year: 'numeric'
            });

        doc.rect(0, 174, W, 38).fill('#FAFAFA');

        doc.fontSize(10)
            .fillColor(GRAY)
            .font('Helvetica')
            .text('Receipt No:', 50, 185);
        doc.fontSize(10)
            .fillColor(DARK)
            .font('Helvetica-Bold')
            .text(`RCP-${receiptNo}`, 120, 185);

        doc.fontSize(10)
            .fillColor(GRAY)
            .font('Helvetica')
            .text('Date of Issue:', W - 230, 185);
        doc.fontSize(10)
            .fillColor(DARK)
            .font('Helvetica-Bold')
            .text(issueDate, W - 150, 185);

        doc.rect(0, 212, W, 1).fill('#E5E7EB');

        // ─── STUDENT DETAILS BOX ─────────────────────────
        // Light purple background box
        doc.rect(40, 228, W - 80, 110)
            .fill(LIGHT)
            .stroke(PURPLE);

        doc.fontSize(9)
            .fillColor(PURPLE)
            .font('Helvetica-Bold')
            .text('STUDENT DETAILS', 56, 238);

        doc.rect(56, 250, W - 112, 1).fill(PURPLE);

        // Left column
        const s = fee.student;
        doc.fontSize(10).fillColor(GRAY).font('Helvetica').text('Student Name', 56, 260);
        doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
            .text(s?.name || 'N/A', 56, 275);

        doc.fontSize(10).fillColor(GRAY).font('Helvetica').text('Father\'s Name', 56, 298);
        doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
            .text(s?.fatherName || 'N/A', 56, 313);

        // Middle column
        doc.fontSize(10).fillColor(GRAY).font('Helvetica').text('Class & Section', 220, 260);
        doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
            .text(`Class ${s?.class || 'N/A'} — Section ${s?.section || 'N/A'}`, 220, 275);

        doc.fontSize(10).fillColor(GRAY).font('Helvetica').text('Roll Number', 220, 298);
        doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
            .text(s?.rollNumber || 'N/A', 220, 313);

        // Right column
        doc.fontSize(10).fillColor(GRAY).font('Helvetica').text('Admission No', 390, 260);
        doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
            .text(s?.admissionNumber || 'N/A', 390, 275);

        doc.fontSize(10).fillColor(GRAY).font('Helvetica').text('Academic Year', 390, 298);
        doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
            .text(fee.year ? `${fee.year - 1}-${fee.year}` : '2025-26', 390, 313);

        // ─── FEE TABLE ────────────────────────────────────
        // Table header
        doc.rect(40, 358, W - 80, 32).fill(PURPLE);

        doc.fontSize(10).fillColor(WHITE).font('Helvetica-Bold')
            .text('DESCRIPTION', 56, 369);
        doc.text('MONTH', 270, 369);
        doc.text('YEAR', 370, 369);
        doc.text('AMOUNT', 460, 369);

        // Table row 1
        doc.rect(40, 390, W - 80, 34).fill('#FAFAFA').stroke('#E5E7EB');

        doc.fontSize(11).fillColor(DARK).font('Helvetica')
            .text(fee.feeType || 'Tuition Fee', 56, 401);
        doc.text(fee.month || 'N/A', 270, 401);
        doc.text(String(fee.year || 2025), 370, 401);
        doc.font('Helvetica-Bold')
            .text(`₹ ${fee.amount?.toLocaleString('en-IN') || '0'}`, 460, 401);

        // Total row
        doc.rect(40, 424, W - 80, 38).fill(LIGHT).stroke(PURPLE);

        doc.fontSize(12).fillColor(PURPLE).font('Helvetica-Bold')
            .text('TOTAL AMOUNT', 270, 437);
        doc.fontSize(14).fillColor(PURPLE).font('Helvetica-Bold')
            .text(`₹ ${fee.amount?.toLocaleString('en-IN') || '0'}`, 450, 435);

        // ─── PAYMENT INFO ROW ────────────────────────────
        doc.rect(40, 476, (W - 80) / 2 - 5, 48).fill('#F0FDF4').stroke('#16A34A');
        doc.rect(40 + (W - 80) / 2 + 5, 476, (W - 80) / 2 - 5, 48)
            .fill('#EFF6FF').stroke('#2563EB');

        // Payment Status
        doc.fontSize(9).fillColor(GRAY).font('Helvetica')
            .text('PAYMENT STATUS', 56, 484);
        const statusColor = fee.status === 'Paid' ? GREEN :
            fee.status === 'Overdue' ? '#DC2626' : '#D97706';
        doc.fontSize(14).fillColor(statusColor).font('Helvetica-Bold')
            .text(fee.status?.toUpperCase() || 'PENDING', 56, 497);

        // Payment Method
        const midX = 40 + (W - 80) / 2 + 20;
        doc.fontSize(9).fillColor(GRAY).font('Helvetica')
            .text('PAYMENT METHOD', midX, 484);
        doc.fontSize(14).fillColor('#2563EB').font('Helvetica-Bold')
            .text(fee.paymentMethod?.toUpperCase() || 'CASH', midX, 497);

        // ─── PAID STAMP (if paid) ─────────────────────────
        if (fee.status === 'Paid') {
            doc.save();
            doc.translate(W - 130, 390);
            doc.rotate(-25);
            doc.roundedRect(-50, -22, 100, 44, 6)
                .stroke(GREEN);
            doc.roundedRect(-48, -20, 96, 40, 5)
                .stroke(GREEN);
            doc.fontSize(22).fillColor(GREEN).font('Helvetica-Bold')
                .text('PAID', -36, -12, { width: 72, align: 'center' });
            doc.restore();
        }

        // ─── DIVIDER ─────────────────────────────────────
        doc.rect(40, 542, W - 80, 1).fill('#E5E7EB');

        // ─── SIGNATURE SECTION ───────────────────────────
        // Left signature
        doc.rect(56, 590, 140, 1).fill(DARK);
        doc.fontSize(9).fillColor(GRAY).font('Helvetica')
            .text('Accountant Signature', 56, 596);

        // Right signature  
        doc.rect(W - 196, 590, 140, 1).fill(DARK);
        doc.fontSize(9).fillColor(GRAY).font('Helvetica')
            .text('Principal Signature', W - 196, 596);

        // ─── FOOTER ──────────────────────────────────────
        doc.rect(0, H - 60, W, 60).fill(DARK);

        doc.fontSize(8).fillColor('rgba(255,255,255,0.6)').font('Helvetica')
            .text(
                'This is a computer-generated receipt and does not require a physical signature.',
                0, H - 44, { width: W, align: 'center' }
            );
        doc.fontSize(8).fillColor('rgba(255,255,255,0.4)').font('Helvetica-Bold')
            .text(
                `${school?.schoolName || 'School'} — Powered by Vidya HMS © ${new Date().getFullYear()}`,
                0, H - 28, { width: W, align: 'center' }
            );

        // ─── OUTER BORDER ────────────────────────────────
        doc.rect(15, 15, W - 30, H - 30)
            .stroke('#E5E7EB');

        doc.end();

    } catch (err) {
        console.error('PDF Error:', err);
        res.status(500).json({ msg: 'Error generating receipt' });
    }
});

// Serve index.html for root
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Vidya HMS Server Running on port ${PORT}`);
});
