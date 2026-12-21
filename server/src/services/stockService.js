const Medicine = require('../models/Medicine');
const DoseLog = require('../models/DoseLog');
const StockTransaction = require('../models/StockTransaction');

const daysBetweenUtcDates = (date, referenceDate = new Date()) => {
  const start = new Date(referenceDate);
  start.setUTCHours(0, 0, 0, 0);

  const end = new Date(date);
  end.setUTCHours(0, 0, 0, 0);

  return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
};

const isWithinUtcDayWindow = (days, maxDays) => days >= 0 && days <= maxDays;
const isLowStock = (remainingStock, threshold) => remainingStock <= threshold;

const getStockOverview = async (userId, referenceDate) => {
  const medicines = await Medicine.find({ userId }).sort({ createdAt: -1 });

  return Promise.all(
    medicines.map(async (medicine) => {
      const doseResult = await DoseLog.aggregate([
        {
          $match: {
            userId: medicine.userId,
            medicineId: medicine._id,
            status: 'taken',
          },
        },
        {
          $group: {
            _id: null,
            totalTaken: { $sum: '$quantityTaken' },
          },
        },
      ]);

      const totalTaken = doseResult[0]?.totalTaken || 0;
      const refillResult = await StockTransaction.aggregate([
        {
          $match: {
            userId: medicine.userId,
            medicineId: medicine._id,
            type: 'refill',
          },
        },
        {
          $group: {
            _id: null,
            totalRefilled: { $sum: '$quantity' },
          },
        },
      ]);

      const totalRefilled = refillResult[0]?.totalRefilled || 0;
      const totalPurchased = medicine.quantity + totalRefilled;
      const remainingStock = totalPurchased - totalTaken;
      const calculationDate = referenceDate || new Date();
      const daysUntilExpiry = daysBetweenUtcDates(
        medicine.expiryDate,
        calculationDate
      );
      const daysUntilTreatmentEnd = daysBetweenUtcDates(
        medicine.treatmentEndDate,
        calculationDate
      );

      return {
        medicineId: medicine._id,
        name: medicine.name,
        initialQuantity: medicine.quantity,
        totalRefilled,
        totalPurchased,
        totalTaken,
        remainingStock,
        lowStockThreshold: medicine.lowStockThreshold,
        isLowStock: isLowStock(remainingStock, medicine.lowStockThreshold),
        expiryDate: medicine.expiryDate,
        daysUntilExpiry,
        isExpired: daysUntilExpiry < 0,
        isExpiringSoon: isWithinUtcDayWindow(daysUntilExpiry, 30),
        treatmentEndDate: medicine.treatmentEndDate,
        daysUntilTreatmentEnd,
        isTreatmentEndingSoon: isWithinUtcDayWindow(daysUntilTreatmentEnd, 3),
        isTreatmentCompleted: daysUntilTreatmentEnd < 0,
      };
    })
  );
};

module.exports = {
  daysBetweenUtcDates,
  getStockOverview,
  isLowStock,
  isWithinUtcDayWindow,
};
