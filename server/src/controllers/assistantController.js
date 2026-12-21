const Medicine = require('../models/Medicine');
const {
  askAboutMedicine,
  MedicineInfoServiceError,
} = require('../services/medicineInfoService');

const MEDICINE_ID_PATTERN = /^[a-f\d]{24}$/i;
const DAILYMED_SET_ID_PATTERN =
  /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
const MAX_QUESTION_LENGTH = 500;

const askQuestion = async (req, res) => {
  const { medicineId, question, confirmedSetId } = req.body || {};
  const trimmedQuestion =
    typeof question === 'string' ? question.trim() : '';

  if (
    typeof medicineId !== 'string' ||
    !MEDICINE_ID_PATTERN.test(medicineId)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Select a valid medicine.',
    });
  }

  if (!trimmedQuestion) {
    return res.status(400).json({
      success: false,
      message: 'Enter a question about this medicine.',
    });
  }

  if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Keep your question to ${MAX_QUESTION_LENGTH} characters or fewer.`,
    });
  }

  if (
    confirmedSetId !== undefined &&
    (typeof confirmedSetId !== 'string' ||
      !DAILYMED_SET_ID_PATTERN.test(confirmedSetId))
  ) {
    return res.status(400).json({
      success: false,
      message: 'The confirmed medicine label is invalid.',
    });
  }

  try {
    const medicine = await Medicine.findOne({
      _id: medicineId,
      userId: req.user.userId,
    })
      .select('name dosage')
      .lean();

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found in your account.',
      });
    }

    const result = await askAboutMedicine({
      medicine,
      question: trimmedQuestion,
      confirmedSetId,
    });

    return res.status(200).json({
      success: true,
      medicine: { name: medicine.name },
      ...result,
    });
  } catch (error) {
    if (error instanceof MedicineInfoServiceError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'The medicine assistant could not process this request.',
    });
  }
};

module.exports = { askQuestion };
