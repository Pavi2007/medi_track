
const Medicine = require('../models/Medicine');

// Add a new medicine
const addMedicine = async (req, res) => {
  try {
    const {
      name,
      dosage,
      quantity,
      purchaseDate,
      expiryDate,
      treatmentStartDate,
      treatmentEndDate,
      imageUrl,
    } = req.body;

    // Validate required fields
    if (
      !name ||
      !dosage ||
      quantity === undefined ||
      !purchaseDate ||
      !expiryDate ||
      !treatmentStartDate ||
      !treatmentEndDate
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required medicine details',
      });
    }

    // Validate quantity
    if (!Number.isInteger(quantity) || quantity < 0) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a non-negative whole number',
      });
    }

    // Validate dates
    const dates = [
      purchaseDate,
      expiryDate,
      treatmentStartDate,
      treatmentEndDate,
    ];

    if (dates.some((date) => Number.isNaN(Date.parse(date)))) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid dates',
      });
    }

    if (new Date(expiryDate) <= new Date(purchaseDate)) {
      return res.status(400).json({
        success: false,
        message: 'Expiry date must be after purchase date',
      });
    }

    if (new Date(treatmentEndDate) < new Date(treatmentStartDate)) {
      return res.status(400).json({
        success: false,
        message: 'Treatment end date cannot be before start date',
      });
    }

    // Save medicine under the logged-in user's account
    const medicine = await Medicine.create({
      userId: req.user.userId,
      name,
      dosage,
      quantity,
      purchaseDate,
      expiryDate,
      treatmentStartDate,
      treatmentEndDate,
      imageUrl: imageUrl || '',
    });

    return res.status(201).json({
      success: true,
      message: 'Medicine added successfully',
      medicine,
    });
  } catch (error) {
    console.error('Add medicine error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to add medicine',
    });
  }
};


// Get all medicines belonging to the logged-in user
const getMedicines = async (req, res) => {
  try {
    const medicines = await Medicine.find({
      userId: req.user.userId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: medicines.length,
      medicines,
    });
  } catch (error) {
    console.error('Get medicines error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve medicines',
    });
  }
};


const getMedicineById = async (req, res) => {
  try {
    const medicine = await Medicine.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found',
      });
    }

    return res.status(200).json({
      success: true,
      medicine,
    });
  } catch (error) {
    console.error('Get medicine error:', error.message);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid medicine ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve medicine',
    });
  }
};


const updateMedicine = async (req, res) => {
  try {
    const allowedFields = [
      'name',
      'dosage',
      'quantity',
      'purchaseDate',
      'expiryDate',
      'treatmentStartDate',
      'treatmentEndDate',
      'imageUrl',
    ];

    const updates = {};

    // Accept only the fields users are allowed to update
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one field to update',
      });
    }

    // Validate quantity
    if (
      updates.quantity !== undefined &&
      (!Number.isInteger(updates.quantity) || updates.quantity < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a non-negative whole number',
      });
    }

    // Validate date values
    const dateFields = [
      'purchaseDate',
      'expiryDate',
      'treatmentStartDate',
      'treatmentEndDate',
    ];

    for (const field of dateFields) {
      if (
        updates[field] !== undefined &&
        (typeof updates[field] !== 'string' ||
          Number.isNaN(Date.parse(updates[field])))
      ) {
        return res.status(400).json({
          success: false,
          message: `Please provide a valid ${field}`,
        });
      }
    }

    // Find medicine belonging to the logged-in user
    const medicine = await Medicine.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found',
      });
    }

    // Apply the permitted changes
    Object.assign(medicine, updates);

    // Check date relationships
    if (medicine.expiryDate <= medicine.purchaseDate) {
      return res.status(400).json({
        success: false,
        message: 'Expiry date must be after purchase date',
      });
    }

    if (medicine.treatmentEndDate < medicine.treatmentStartDate) {
      return res.status(400).json({
        success: false,
        message: 'Treatment end date cannot be before start date',
      });
    }

    await medicine.save();

    return res.status(200).json({
      success: true,
      message: 'Medicine updated successfully',
      medicine,
    });
  } catch (error) {
    console.error('Update medicine error:', error.message);

    if (error.name === 'CastError' || error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid medicine details',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to update medicine',
    });
  }
};

const deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Medicine deleted successfully',
    });
  } catch (error) {
    console.error('Delete medicine error:', error.message);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid medicine ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to delete medicine',
    });
  }
};



module.exports = {
  addMedicine,
  getMedicines,
  getMedicineById,
  updateMedicine,
  deleteMedicine,
};