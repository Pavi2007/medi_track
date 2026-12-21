
const Schedule = require('../models/Schedule');
const Medicine = require('../models/Medicine');

// Create a medicine schedule
const createSchedule = async (req, res) => {
  try {
    const { medicineId, daysOfWeek, time, foodInstruction } = req.body;

    // Check required fields
    if (
      !medicineId ||
      !Array.isArray(daysOfWeek) ||
      daysOfWeek.length === 0 ||
      !time
    ) {
      return res.status(400).json({
        success: false,
        message: 'Medicine, days and time are required',
      });
    }

    // Check time format
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return res.status(400).json({
        success: false,
        message: 'Time must be in HH:mm format',
      });
    }

    // Check medicine belongs to logged-in user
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

    // Create schedule
    const schedule = await Schedule.create({
      userId: req.user.userId,
      medicineId,
      daysOfWeek,
      time,
      foodInstruction: foodInstruction || 'none',
    });

    return res.status(201).json({
      success: true,
      message: 'Medicine schedule created successfully',
      schedule,
    });
  } catch (error) {
    console.error('Create schedule error:', error.message);

    if (
      error.name === 'ValidationError' ||
      error.name === 'CastError'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid schedule details',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to create schedule',
    });
  }
};


const getSchedules = async (req, res) => {
  try {
    const schedules = await Schedule.find({
      userId: req.user.userId,
    })
      .populate('medicineId', 'name dosage imageUrl')
      .sort({ time: 1 });

    return res.status(200).json({
      success: true,
      count: schedules.length,
      schedules,
    });
  } catch (error) {
    console.error('Get schedules error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve schedules',
    });
  }
};

const updateSchedule = async (req, res) => {
  try {
    const { daysOfWeek, time, foodInstruction } = req.body;

    const allowedFields = ['daysOfWeek', 'time', 'foodInstruction'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one field to update',
      });
    }

    if (
      daysOfWeek !== undefined &&
      (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one valid day',
      });
    }

    if (
      time !== undefined &&
      (typeof time !== 'string' ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Time must be in HH:mm format',
      });
    }

    const schedule = await Schedule.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found',
      });
    }

    Object.assign(schedule, updates);
    await schedule.save();

    return res.status(200).json({
      success: true,
      message: 'Schedule updated successfully',
      schedule,
    });
  } catch (error) {
    console.error('Update schedule error:', error.message);

    if (error.name === 'CastError' || error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid schedule details',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to update schedule',
    });
  }
};

const deleteSchedule = async (req, res) => {
  try {
    const schedule = await Schedule.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Schedule deleted successfully',
    });
  } catch (error) {
    console.error('Delete schedule error:', error.message);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid schedule ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to delete schedule',
    });
  }
};

module.exports = {
  createSchedule,
  getSchedules,
  updateSchedule,
  deleteSchedule,
};