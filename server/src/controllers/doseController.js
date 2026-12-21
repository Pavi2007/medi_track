
const DoseLog = require('../models/DoseLog');
const Medicine = require('../models/Medicine');
const Schedule = require('../models/Schedule');

// Record a dose
const recordDose = async (req, res) => {
  try {
    const {
  medicineId,
  scheduleId,
  scheduledDate,
  status,
  notes,
  quantityTaken,
} = req.body;
    // Validate required fields
    if (!medicineId || !scheduleId || !scheduledDate || !status) {
      return res.status(400).json({
        success: false,
        message: 'Medicine, schedule, date and status are required',
      });
    }

    // Validate status
    const validStatuses = ['taken', 'skipped', 'missed'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be taken, skipped or missed',
      });
    }

    // 
    const tabletsTaken = quantityTaken ?? (status === 'taken' ? 1 : 0);

    if (
    !Number.isInteger(tabletsTaken) ||
    tabletsTaken < 0 ||
    (status === 'taken' && tabletsTaken < 1) ||
    (status !== 'taken' && tabletsTaken !== 0)
    ) {
    return res.status(400).json({
        success: false,
        message: 'Enter a valid quantity of tablets taken',
    });
    }
    // Validate date
    if (
      typeof scheduledDate !== 'string' ||
      Number.isNaN(Date.parse(scheduledDate))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid scheduled date',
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

    // Check schedule ownership and medicine relationship
    const schedule = await Schedule.findOne({
      _id: scheduleId,
      medicineId,
      userId: req.user.userId,
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found for this medicine',
      });
    }

    const doseDate = new Date(scheduledDate);

    // Store the date consistently at midnight UTC
    doseDate.setUTCHours(0, 0, 0, 0);

    // Create dose record
    const dose = await DoseLog.create({
      userId: req.user.userId,
      medicineId,
      scheduleId,
      scheduledDate: doseDate,
      status,
      quantityTaken: tabletsTaken,
      takenAt: status === 'taken' ? new Date() : null,
      notes: notes || '',
    });

    return res.status(201).json({
      success: true,
      message: 'Dose recorded successfully',
      dose,
    });

  } catch (error) {
    console.error('Record dose error:', error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A record already exists for this scheduled dose',
      });
    }

    if (error.name === 'CastError' || error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid dose details',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to record dose',
    });
  }
};

const getDoseHistory = async (req, res) => {
  try {
    const doses = await DoseLog.find({
      userId: req.user.userId,
    })
      .populate('medicineId', 'name dosage imageUrl')
      .populate('scheduleId', 'time foodInstruction daysOfWeek')
      .sort({ scheduledDate: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: doses.length,
      doses,
    });
  } catch (error) {
    console.error('Get dose history error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve dose history',
    });
  }
};


// Update a dose record
const updateDose = async (req, res) => {
  try {
    const { status, notes , quantityTaken  } = req.body;

    if (status !== undefined &&
        !['taken', 'skipped', 'missed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid dose status',
      });
    }

    if (notes !== undefined && typeof notes !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Notes must be text',
      });
    }

    const dose = await DoseLog.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!dose) {
      return res.status(404).json({
        success: false,
        message: 'Dose record not found',
      });
    }
    const newStatus = status ?? dose.status;

    const newQuantity =
    quantityTaken ??
    (status !== undefined
        ? (newStatus === 'taken' ? 1 : 0)
        : dose.quantityTaken);

    if (
    !Number.isInteger(newQuantity) ||
    newQuantity < 0 ||
    (newStatus === 'taken' && newQuantity < 1) ||
    (newStatus !== 'taken' && newQuantity !== 0)
    ) {
    return res.status(400).json({
        success: false,
        message: 'Enter a valid quantity of tablets taken',
    });
    }
    if (status !== undefined) {
      dose.status = status;
      dose.takenAt = status === 'taken' ? new Date() : null;
    }

    if (notes !== undefined) {
      dose.notes = notes;
    }
    dose.quantityTaken = newQuantity;
    await dose.save();

    return res.status(200).json({
      success: true,
      message: 'Dose record updated successfully',
      dose,
    });
  } catch (error) {
    console.error('Update dose error:', error.message);
    if (error.name === 'CastError') {
    return res.status(400).json({
        success: false,
        message: 'Invalid dose ID',
    });
    }
    return res.status(500).json({
      success: false,
      message: 'Unable to update dose record',
    });
  }
};


// Delete a dose record
const deleteDose = async (req, res) => {
  try {
    const dose = await DoseLog.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!dose) {
      return res.status(404).json({
        success: false,
        message: 'Dose record not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Dose record deleted successfully',
    });
  } catch (error) {
    console.error('Delete dose error:', error.message);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid dose ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to delete dose record',
    });
  }
};


module.exports = {
  recordDose,
  getDoseHistory,
  updateDose,
  deleteDose,
};