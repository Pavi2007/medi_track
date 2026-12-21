
const Medicine = require('../models/Medicine');
const StockTransaction = require('../models/StockTransaction');

// Add medicine refill
const addRefill = async (req, res) => {
  try {
    const {
      medicineId,
      quantity,
      purchaseDate,
      expiryDate,
    } = req.body;

    // Validate required fields
    if (
      !medicineId ||
      quantity === undefined ||
      !purchaseDate ||
      !expiryDate
    ) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required',
      });
    }

    // Validate quantity
    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a positive whole number',
      });
    }

    // Validate dates
    const purchase = new Date(purchaseDate);
    const expiry = new Date(expiryDate);

    if (
      isNaN(purchase.getTime()) ||
      isNaN(expiry.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid purchase or expiry date',
      });
    }

    if (expiry < purchase) {
      return res.status(400).json({
        success: false,
        message: 'Expiry date must be after purchase date',
      });
    }

    // Check medicine ownership
    const medicine = await Medicine.findOne({
      _id: medicineId,
      userId: req.user.userId,
    });

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found',
      });
    }

    // Save refill record
    const refill = await StockTransaction.create({
      userId: req.user.userId,
      medicineId,
      type: 'refill',
      quantity,
      purchaseDate: purchase,
      expiryDate: expiry,
    });

    return res.status(201).json({
      success: true,
      message: 'Medicine refill added successfully',
      refill,
    });

  } catch (error) {
    console.error('Add refill error:', error.message);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid medicine ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to add medicine refill',
    });
  }
};


// Get refill history
const getRefillHistory = async (req, res) => {
  try {
    const refills = await StockTransaction.find({
      userId: req.user.userId,
      type: 'refill',
    })
      .populate('medicineId', 'name dosage imageUrl')
      .sort({ purchaseDate: -1 });

    return res.status(200).json({
      success: true,
      count: refills.length,
      refills,
    });
  } catch (error) {
    console.error('Get refill history error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve refill history',
    });
  }
};

// Update a refill record
const updateRefill = async (req, res) => {
  try {
    const { quantity, purchaseDate, expiryDate } = req.body;

    if (
      quantity === undefined &&
      purchaseDate === undefined &&
      expiryDate === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one field to update',
      });
    }

    if (
      quantity !== undefined &&
      (!Number.isInteger(quantity) || quantity < 1)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a positive whole number',
      });
    }

    const refill = await StockTransaction.findOne({
      _id: req.params.id,
      userId: req.user.userId,
      type: 'refill',
    });

    if (!refill) {
      return res.status(404).json({
        success: false,
        message: 'Refill record not found',
      });
    }

    const newPurchaseDate =
      purchaseDate !== undefined
        ? new Date(purchaseDate)
        : refill.purchaseDate;

    const newExpiryDate =
      expiryDate !== undefined
        ? new Date(expiryDate)
        : refill.expiryDate;

    if (
      isNaN(newPurchaseDate.getTime()) ||
      isNaN(newExpiryDate.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid purchase or expiry date',
      });
    }

    if (newExpiryDate < newPurchaseDate) {
      return res.status(400).json({
        success: false,
        message: 'Expiry date must be after purchase date',
      });
    }

    if (quantity !== undefined) refill.quantity = quantity;
    refill.purchaseDate = newPurchaseDate;
    refill.expiryDate = newExpiryDate;

    await refill.save();

    return res.status(200).json({
      success: true,
      message: 'Refill updated successfully',
      refill,
    });
  } catch (error) {
    console.error('Update refill error:', error.message);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid refill ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to update refill',
    });
  }
};


// Delete a refill record
const deleteRefill = async (req, res) => {
  try {
    const refill = await StockTransaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.userId,
      type: 'refill',
    });

    if (!refill) {
      return res.status(404).json({
        success: false,
        message: 'Refill record not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Refill deleted successfully',
    });
  } catch (error) {
    console.error('Delete refill error:', error.message);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid refill ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to delete refill',
    });
  }
};


module.exports = {
  addRefill,
  getRefillHistory,
  updateRefill,
  deleteRefill,
};