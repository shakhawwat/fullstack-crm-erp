const router = require('express').Router();
const { dashboardData } = require('../utils/dashboardData');
const { requirePermission } = require('../middleware/auth');
router.get('/summary', requirePermission('dashboard.view'), async (req,res,next) => {
  try { res.set('Cache-Control','no-store').json(await dashboardData(req.user,req.query)); }
  catch(error) { if(error.statusCode===400) return res.status(400).json({success:false,message:error.message}); next(error); }
});
module.exports=router;
