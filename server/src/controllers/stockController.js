
const { getStockOverview: calculateStockOverview } = require('../services/stockService');


// Get stock details for all medicines
const getStockOverview = async (req, res) => {
  try {
    const stockDetails = await calculateStockOverview(req.user.userId);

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
