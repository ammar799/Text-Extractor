const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Tesseract = require('tesseract.js');
const pdfParse = require('pdf-parse');

const app = express();
const PORT = 8080;

// Configure EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));




// Configure Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, JPG, PNG) and PDF files are allowed'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Middleware
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('/', (req, res) => {
  res.redirect('/home');
});

app.get('/home', (req, res) => {
  res.render('index', { error: null });
});
// In your app.js, you can improve OCR with:

app.post('/extract-text', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.render('index', { error: 'Please select a file to upload' });
    }

    let extractedText = '';
    const filePath = req.file.path;
    const fileExtension = path.extname(req.file.originalname).toLowerCase();

    if (['.jpg', '.jpeg', '.png'].includes(fileExtension)) {
      // Extract text from image using Tesseract.js
      const result = await Tesseract.recognize(
        filePath,
        'eng',
        { logger: m => console.log(m) }
      );
      extractedText = result.data.text;
    } else if (fileExtension === '.pdf') {
      // Extract text from PDF using pdf-parse
      const dataBuffer = fs.readFileSync(filePath);
      const data = await pdfParse(dataBuffer);
      extractedText = data.text;
    }

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    res.render('result', {
      text: extractedText || 'No text could be extracted from the file.',
      fileName: req.file.originalname
    });

  } catch (error) {
    console.error('Error:', error);
    
    // Clean up file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.render('index', { error: 'Error processing file: ' + error.message });
  }
});


// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  res.render('index', { error: err.message });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}/home`);
});