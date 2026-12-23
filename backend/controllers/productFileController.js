const fs = require('fs');
const os = require('os');
const path = require('path');
const multer = require('multer');
const mongoose = require('mongoose');
const { GridFSBucket } = mongoose.mongo;
const { ObjectId } = mongoose.Types;
const Product = require('../models/Product');
const ProductSubmission = require('../models/ProductSubmission');
const asyncHandler = require('../middleware/asyncHandler');

const MAX_PDF_BYTES = 100 * 1024 * 1024;
const upload = multer({
  storage: multer.diskStorage({ destination: os.tmpdir(), filename: (_req, _file, callback) => callback(null, `bebook-${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`) }),
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => callback(file.mimetype === 'application/pdf' ? null : Object.assign(new Error('El archivo debe ser PDF.'), { status: 400 }), file.mimetype === 'application/pdf'),
});

const getBucket = () => new GridFSBucket(mongoose.connection.db, { bucketName: 'productPdfs' });

const uploadProductPdf = asyncHandler(async (req, res) => {
  if (!req.file) { res.status(400); throw new Error('Adjuntá un archivo PDF.'); }
  const tempPath = req.file.path;
  try {
    const handle = await fs.promises.open(tempPath, 'r');
    const signature = Buffer.alloc(5);
    await handle.read(signature, 0, signature.length, 0);
    await handle.close();
    if (signature.toString() !== '%PDF-') { res.status(400); throw new Error('El archivo no parece ser un PDF válido.'); }
    const fileId = new ObjectId();
    await new Promise((resolve, reject) => {
      const stream = getBucket().openUploadStreamWithId(fileId, path.basename(req.file.originalname).slice(0, 180), { contentType: 'application/pdf', metadata: { owner: String(req.user._id) } });
      stream.on('error', reject); stream.on('finish', resolve); fs.createReadStream(tempPath).pipe(stream);
    });
    res.status(201).json({ pdfUrl: `/api/products/files/${fileId}` });
  } finally {
    await fs.promises.unlink(tempPath).catch(() => {});
  }
});

const streamProductPdf = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) { res.status(404); throw new Error('No se encontró el PDF.'); }
  const product = await Product.findOne({ pdfUrl: { $regex: new RegExp(`/products/files/${req.params.id}$`) } }).select('name isFree');
  if (!product) { res.status(404); throw new Error('El PDF todavía no está publicado.'); }
  const fileId = new ObjectId(req.params.id);
  const file = await getBucket().find({ _id: fileId }).limit(1).next();
  if (!file) { res.status(404); throw new Error('No se encontró el PDF.'); }
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${String(file.filename).replace(/["\\\r\n]/g, '_')}"`, 'Content-Length': String(file.length), 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
  getBucket().openDownloadStream(fileId).on('error', error => { if (!res.headersSent) res.status(404).end(); else res.destroy(error); }).pipe(res);
});

module.exports = { uploadProductPdf, streamProductPdf, productPdfUpload: upload.single('pdf') };
