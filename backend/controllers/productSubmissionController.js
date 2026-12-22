const Product = require('../models/Product');
const ProductSubmission = require('../models/ProductSubmission');
const asyncHandler = require('../middleware/asyncHandler');

const validateSubmission = ({ name, author, image, description, category, tags, price }) => {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanAuthor = typeof author === 'string' ? author.trim() : '';
  const cleanDescription = typeof description === 'string' ? description.trim() : '';
  const cleanCategory = typeof category === 'string' ? category.trim() : '';
  const cleanTags = Array.isArray(tags) ? [...new Set(tags.map(tag => typeof tag === 'string' ? tag.trim().toLowerCase() : '').filter(Boolean))] : [];
  const validImage = typeof image === 'string' && image.length <= 5_500_000 && /^data:image\/(webp|png|jpeg);base64,[a-z\d+/]+=*$/i.test(image);
  if (cleanName.length < 3 || cleanName.length > 60 || !/^[\p{L}\p{N}][\p{L}\p{N} '\u2019-]*$/u.test(cleanName)) throw Object.assign(new Error('El título debe tener entre 3 y 60 caracteres válidos.'), { status: 400 });
  if (cleanAuthor.length < 2 || cleanAuthor.length > 80) throw Object.assign(new Error('Ingresá el nombre del autor del libro.'), { status: 400 });
  if (cleanDescription.length < 5 || cleanDescription.length > 50) throw Object.assign(new Error('La descripción debe tener entre 5 y 50 caracteres.'), { status: 400 });
  if (cleanCategory.length < 2 || cleanCategory.length > 40) throw Object.assign(new Error('Seleccioná una categoría válida.'), { status: 400 });
  if (cleanTags.length < 1 || cleanTags.length > 5 || cleanTags.some(tag => tag.length < 2 || tag.length > 20 || !/^[\p{L}\p{N} -]+$/u.test(tag))) throw Object.assign(new Error('Ingresá entre 1 y 5 tags válidos.'), { status: 400 });
  if (!Number.isFinite(Number(price)) || Number(price) < 1 || Number(price) > 100_000_000) throw Object.assign(new Error('Ingresá un precio válido.'), { status: 400 });
  if (!validImage) throw Object.assign(new Error('La foto del libro no es válida.'), { status: 400 });
  return { name: cleanName, author: cleanAuthor, image, description: cleanDescription, category: cleanCategory, tags: cleanTags, price: Number(price) };
};

const createSubmission = asyncHandler(async (req, res) => {
  const data = validateSubmission(req.body);
  const submission = await ProductSubmission.create({ ...data, type: 'Libro', seller: req.user._id, sellerPseudonym: req.user.pseudonym?.trim() || req.user.name });
  res.status(201).json(submission);
});

const getMySubmissions = asyncHandler(async (req, res) => {
  const submissions = await ProductSubmission.find({ seller: req.user._id }).sort({ createdAt: -1 });
  res.json({ submissions });
});

const getModerationQueue = asyncHandler(async (_req, res) => {
  const submissions = await ProductSubmission.find({ status: 'pending' }).sort({ createdAt: 1 }).populate('seller', 'name pseudonym email');
  res.json({ submissions });
});

const approveSubmission = asyncHandler(async (req, res) => {
  const checks = req.body?.checks || {};
  if (!['isBook', 'relevantTitle', 'goodCondition', 'lawfulSale'].every(key => checks[key] === true)) {
    res.status(400); throw new Error('Confirmá todos los criterios de moderación antes de aprobar.');
  }
  const submission = await ProductSubmission.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: { status: 'approving', reviewedBy: req.user._id, moderationChecks: checks } },
    { new: true }
  );
  if (!submission) { res.status(404); throw new Error('La publicación ya no está pendiente o no existe.'); }
  let publishedProduct;
  try {
    publishedProduct = await Product.create({ name: submission.name, author: submission.author, image: submission.image, description: submission.description, category: submission.category, type: 'Libro', price: submission.price, countInStock: 1, isFree: false, tags: submission.tags, sellerPseudonym: submission.sellerPseudonym, isCommunityProduct: true });
    submission.status = 'approved'; submission.reviewedAt = new Date(); submission.publishedProduct = publishedProduct._id;
    await submission.save();
    res.json({ submission, product: publishedProduct });
  } catch (error) {
    if (publishedProduct) await Product.deleteOne({ _id: publishedProduct._id });
    await ProductSubmission.updateOne({ _id: submission._id, status: 'approving' }, { $set: { status: 'pending', reviewedBy: null } });
    throw error;
  }
});

const rejectSubmission = asyncHandler(async (req, res) => {
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  if (note.length < 10 || note.length > 300) { res.status(400); throw new Error('Indicá un motivo de rechazo de 10 a 300 caracteres.'); }
  const submission = await ProductSubmission.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: { status: 'rejected', reviewNote: note, reviewedBy: req.user._id, reviewedAt: new Date() } },
    { new: true }
  );
  if (!submission) { res.status(404); throw new Error('La publicación ya no está pendiente o no existe.'); }
  res.json({ submission });
});

module.exports = { createSubmission, getMySubmissions, getModerationQueue, approveSubmission, rejectSubmission };
