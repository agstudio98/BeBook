const Sucursal = require('../models/Sucursal');
const SucursalSubmission = require('../models/SucursalSubmission');
const asyncHandler = require('../middleware/asyncHandler');

const createSucursalSubmission = asyncHandler(async (req, res) => {
  const fields = ['name', 'kind', 'address', 'city', 'province', 'phone', 'email', 'contactName'];
  const data = Object.fromEntries(fields.map(key => [key, typeof req.body[key] === 'string' ? req.body[key].trim() : '']));
  data.postalCode = typeof req.body.postalCode === 'string' ? req.body.postalCode.trim() : '';
  data.notes = typeof req.body.notes === 'string' ? req.body.notes.trim() : '';
  data.country = typeof req.body.country === 'string' && req.body.country.trim() ? req.body.country.trim() : 'Argentina';
  if (data.name.length < 2 || data.name.length > 100 || !['Librería', 'Biblioteca'].includes(data.kind) || !data.address || !data.city || !data.province || !data.phone || !data.contactName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.notes.length > 1000) {
    res.status(400); throw new Error('Completá los datos de la institución, su dirección y un contacto válido.');
  }
  const submission = await SucursalSubmission.create({ ...data, requester: req.user._id });
  res.status(201).json({ submission, message: 'Propuesta enviada a moderación.' });
});

const getSucursalModerationQueue = asyncHandler(async (_req, res) => {
  const submissions = await SucursalSubmission.find({ status: 'pending' }).sort({ createdAt: 1 }).populate('requester', 'name pseudonym email');
  res.json({ submissions });
});

const approveSucursalSubmission = asyncHandler(async (req, res) => {
  const verified = req.body?.verified === true;
  const longitude = Number(req.body?.longitude);
  const latitude = Number(req.body?.latitude);
  if (!verified || !Number.isFinite(longitude) || longitude < -180 || longitude > 180 || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    res.status(400); throw new Error('Confirmá que contactaste y verificaste el lugar, e ingresá coordenadas válidas.');
  }
  const submission = await SucursalSubmission.findOne({ _id: req.params.id, status: 'pending' });
  if (!submission) { res.status(404); throw new Error('La propuesta ya no está pendiente o no existe.'); }
  const sucursal = await Sucursal.create({
    name: submission.name, address: submission.address, city: submission.city, province: submission.province,
    postalCode: submission.postalCode, country: submission.country, phone: submission.phone, email: submission.email,
    location: { type: 'Point', coordinates: [longitude, latitude] },
    image: submission.kind === 'Biblioteca' ? 'Library' : 'Book', services: [],
  });
  submission.status = 'approved'; submission.reviewedBy = req.user._id; submission.reviewedAt = new Date(); submission.publishedSucursal = sucursal._id;
  try { await submission.save(); }
  catch (error) { await Sucursal.deleteOne({ _id: sucursal._id }); throw error; }
  res.json({ submission, sucursal });
});

const rejectSucursalSubmission = asyncHandler(async (req, res) => {
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  if (note.length < 10 || note.length > 300) { res.status(400); throw new Error('Indicá un motivo de rechazo de 10 a 300 caracteres.'); }
  const submission = await SucursalSubmission.findOneAndUpdate({ _id: req.params.id, status: 'pending' }, { $set: { status: 'rejected', reviewNote: note, reviewedBy: req.user._id, reviewedAt: new Date() } }, { new: true });
  if (!submission) { res.status(404); throw new Error('La propuesta ya no está pendiente o no existe.'); }
  res.json({ submission });
});

module.exports = { createSucursalSubmission, getSucursalModerationQueue, approveSucursalSubmission, rejectSucursalSubmission };
