const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, min: 0, default: null }, // original price, shown struck through
    category: { type: String, trim: true, maxlength: 60, default: '' },
    description: { type: String, trim: true, maxlength: 3000, default: '' },
    images: [{ type: String }], // ids of documents in the Image collection
    inStock: { type: Boolean, default: true },
    visible: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Images live in MongoDB because free hosts erase files saved on their disk.
const imageSchema = new mongoose.Schema(
  { data: { type: Buffer, required: true }, type: { type: String, required: true } },
  { timestamps: true }
);

module.exports = {
  Product: mongoose.model('Product', productSchema),
  Image: mongoose.model('Image', imageSchema),
};
