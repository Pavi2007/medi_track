
const Medicine = require('../models/Medicine');
const DoseLog = require('../models/DoseLog');
const StockTransaction = require('../models/StockTransaction');


// Get stock details for all medicines
const getStockOverview = async (req, res) => {
  try {
    const medicines = await Medicine.find({
      userId: req.user.userId,
    }).sort({ createdAt: -1 });

    const stockDetails = await Promise.all(
      medicines.map(async (medicine) => {
        // Calculate total tablets taken
        const result = await DoseLog.aggregate([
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
              totalTaken: {
                $sum: '$quantityTaken',
              },
            },
          },
        ]);

        const totalTaken = result[0]?.totalTaken || 0;
        // Calculate total tablets purchased through refills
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
            totalRefilled: {
                $sum: '$quantity',
            },
            },
        },
        ]);

const totalRefilled = refillResult[0]?.totalRefilled || 0;
        // Calculate remaining stock
        const totalPurchased = medicine.quantity + totalRefilled;

        const remainingStock = totalPurchased - totalTaken;
        // Calculate expiry information
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        const expiry = new Date(medicine.expiryDate);
        expiry.setUTCHours(0, 0, 0, 0);

        const daysUntilExpiry = Math.ceil(
          (expiry - today) / (1000 * 60 * 60 * 24)
        );

        // Calculate treatment end information
        const treatmentEnd = new Date(medicine.treatmentEndDate);
        treatmentEnd.setUTCHours(0, 0, 0, 0);

        const daysUntilTreatmentEnd = Math.ceil(
        (treatmentEnd - today) / (1000 * 60 * 60 * 24)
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

          isLowStock:
            remainingStock <= medicine.lowStockThreshold,

          expiryDate: medicine.expiryDate,
          daysUntilExpiry,

          isExpired: daysUntilExpiry < 0,

          isExpiringSoon:
            daysUntilExpiry >= 0 && daysUntilExpiry <= 30,

        
            treatmentEndDate: medicine.treatmentEndDate,

        daysUntilTreatmentEnd,

        isTreatmentEndingSoon:
        daysUntilTreatmentEnd >= 0 &&
        daysUntilTreatmentEnd <= 3,

        isTreatmentCompleted:
        daysUntilTreatmentEnd < 0,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: stockDetails.length,
      stock: stockDetails,
    });

  } catch (error) {
    console.error('Stock overview error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve stock details',
    });
  }
};

module.exports = {
  getStockOverview,
};
