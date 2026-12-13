const express = require('express');
const mongoose = require('mongoose');
const Employee = require('../models/employee');
const Attendance = require('../models/attendance');
const Leave = require('../models/leave');
const Payroll = require('../models/payroll');
const asyncHandler = require('../utils/asyncHandler');
const { n, validateObjectIdParam } = require('../utils/api');
const { wantsPagination, pagination, pagedPayload, escapeRegex } = require('../utils/pagination');

const router = express.Router();

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({ success: true, module: 'hr-management', status: 'ok' });
});

// Summary KPI endpoint
router.get('/summary', asyncHandler(async (req, res) => {
  const month = String(req.query.month || new Date().toISOString().slice(0, 7)).trim();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [
    totalEmployees,
    activeEmployees,
    presentToday,
    pendingLeaves,
    payrollAgg,
  ] = await Promise.all([
    Employee.countDocuments(),
    Employee.countDocuments({ status: 'Active' }),
    Attendance.countDocuments({
      date: { $gte: todayStart, $lte: todayEnd },
      status: { $in: ['Present', 'Late', 'Half Day'] },
    }),
    Leave.countDocuments({ status: 'Pending' }),
    Payroll.aggregate([
      { $match: { month } },
      { $group: { _id: null, total: { $sum: '$netSalary' } } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      totalEmployees,
      activeEmployees,
      presentToday,
      pendingLeaves,
      payrollMonth: month,
      payrollTotal: payrollAgg[0]?.total || 0,
    },
  });
}));

// -------------------------------------------------------------
// EMPLOYEES CRUD
// -------------------------------------------------------------

router.get('/employees', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.department) filter.department = req.query.department;

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { employeeId: rx },
      { name: rx },
      { phone: rx },
      { email: rx },
      { department: rx },
      { designation: rx },
    ];
  }

  if (!wantsPagination(req)) {
    const employees = await Employee.find(filter).sort({ createdAt: -1, _id: -1 }).lean();
    return res.json({ success: true, data: employees });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await Employee.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

router.get('/employees/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id).lean();
  if (!employee) return res.status(404).json({ success: false, error: 'Employee not found' });
  return res.json({ success: true, data: employee });
}));

router.post('/employees', asyncHandler(async (req, res) => {
  const body = req.body || {};
  let employeeId = String(body.employeeId || '').trim();

  if (!employeeId) {
    const count = await Employee.countDocuments();
    employeeId = `EMP-${String(count + 1).padStart(4, '0')}`;
  }

  const existing = await Employee.findOne({ employeeId });
  if (existing) {
    return res.status(400).json({ success: false, error: `Employee ID "${employeeId}" already exists.` });
  }

  if (!body.name || !String(body.name).trim()) {
    return res.status(400).json({ success: false, error: 'Employee name is required' });
  }
  if (!body.phone || !String(body.phone).trim()) {
    return res.status(400).json({ success: false, error: 'Employee phone number is required' });
  }
  if (!body.department || !String(body.department).trim()) {
    return res.status(400).json({ success: false, error: 'Department is required' });
  }
  if (!body.designation || !String(body.designation).trim()) {
    return res.status(400).json({ success: false, error: 'Designation is required' });
  }

  const employee = new Employee({
    employeeId,
    name: String(body.name).trim(),
    phone: String(body.phone).trim(),
    email: body.email ? String(body.email).trim() : null,
    nid: String(body.nid || '').trim(),
    department: String(body.department).trim(),
    designation: String(body.designation).trim(),
    employmentType: body.employmentType || 'Permanent',
    joinDate: body.joinDate ? new Date(body.joinDate) : new Date(),
    basicSalary: n(body.basicSalary),
    status: body.status || 'Active',
    emergencyContactName: String(body.emergencyContactName || '').trim(),
    emergencyContactPhone: String(body.emergencyContactPhone || '').trim(),
    address: String(body.address || '').trim(),
    note: String(body.note || '').trim(),
    createdBy: req.user?.name || req.user?.email || '',
    updatedBy: req.user?.name || req.user?.email || '',
  });

  await employee.save();
  return res.status(201).json({ success: true, data: employee });
}));

router.put('/employees/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) return res.status(404).json({ success: false, error: 'Employee not found' });

  const body = req.body || {};
  if (body.employeeId && String(body.employeeId).trim() !== employee.employeeId) {
    const existing = await Employee.findOne({ employeeId: String(body.employeeId).trim() });
    if (existing && String(existing._id) !== String(employee._id)) {
      return res.status(400).json({ success: false, error: `Employee ID "${body.employeeId}" is already in use.` });
    }
    employee.employeeId = String(body.employeeId).trim();
  }

  if (body.name !== undefined) employee.name = String(body.name).trim();
  if (body.phone !== undefined) employee.phone = String(body.phone).trim();
  if (body.email !== undefined) employee.email = body.email ? String(body.email).trim() : null;
  if (body.nid !== undefined) employee.nid = String(body.nid || '').trim();
  if (body.department !== undefined) employee.department = String(body.department).trim();
  if (body.designation !== undefined) employee.designation = String(body.designation).trim();
  if (body.employmentType !== undefined) employee.employmentType = body.employmentType;
  if (body.joinDate !== undefined) employee.joinDate = body.joinDate ? new Date(body.joinDate) : employee.joinDate;
  if (body.basicSalary !== undefined) employee.basicSalary = n(body.basicSalary);
  if (body.status !== undefined) employee.status = body.status;
  if (body.emergencyContactName !== undefined) employee.emergencyContactName = String(body.emergencyContactName || '').trim();
  if (body.emergencyContactPhone !== undefined) employee.emergencyContactPhone = String(body.emergencyContactPhone || '').trim();
  if (body.address !== undefined) employee.address = String(body.address || '').trim();
  if (body.note !== undefined) employee.note = String(body.note || '').trim();
  employee.updatedBy = req.user?.name || req.user?.email || '';

  await employee.save();
  return res.json({ success: true, data: employee });
}));

router.delete('/employees/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const employee = await Employee.findByIdAndDelete(req.params.id);
  if (!employee) return res.status(404).json({ success: false, error: 'Employee not found' });
  return res.json({ success: true, message: 'Employee deleted successfully' });
}));

// -------------------------------------------------------------
// ATTENDANCE CRUD
// -------------------------------------------------------------

router.get('/attendance', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.employee && mongoose.Types.ObjectId.isValid(req.query.employee)) {
    filter.employee = req.query.employee;
  }

  const from = req.query.date_from || req.query.from;
  const to = req.query.date_to || req.query.to;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  if (!wantsPagination(req)) {
    const records = await Attendance.find(filter)
      .populate('employee', 'name employeeId department')
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .lean();
    return res.json({ success: true, data: records });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await Attendance.find(filter)
    .populate('employee', 'name employeeId department')
    .sort({ date: -1, createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

router.get('/attendance/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const record = await Attendance.findById(req.params.id)
    .populate('employee', 'name employeeId department')
    .lean();
  if (!record) return res.status(404).json({ success: false, error: 'Attendance record not found' });
  return res.json({ success: true, data: record });
}));

router.post('/attendance', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const employeeId = body.employee?._id || body.employee?.id || body.employee;

  if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
    return res.status(400).json({ success: false, error: 'Valid employee is required' });
  }

  const employee = await Employee.findById(employeeId);
  if (!employee) return res.status(404).json({ success: false, error: 'Employee not found' });

  const record = new Attendance({
    employee: employee._id,
    date: body.date ? new Date(body.date) : new Date(),
    status: body.status || 'Present',
    checkIn: String(body.checkIn || '').trim(),
    checkOut: String(body.checkOut || '').trim(),
    overtimeHours: n(body.overtimeHours),
    note: String(body.note || '').trim(),
    createdBy: req.user?.name || req.user?.email || '',
    updatedBy: req.user?.name || req.user?.email || '',
  });

  await record.save();
  await record.populate('employee', 'name employeeId department');
  return res.status(201).json({ success: true, data: record });
}));

router.put('/attendance/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const record = await Attendance.findById(req.params.id);
  if (!record) return res.status(404).json({ success: false, error: 'Attendance record not found' });

  const body = req.body || {};
  const employeeId = body.employee?._id || body.employee?.id || body.employee;
  if (employeeId && mongoose.Types.ObjectId.isValid(employeeId)) {
    record.employee = employeeId;
  }
  if (body.date !== undefined) record.date = body.date ? new Date(body.date) : record.date;
  if (body.status !== undefined) record.status = body.status;
  if (body.checkIn !== undefined) record.checkIn = String(body.checkIn || '').trim();
  if (body.checkOut !== undefined) record.checkOut = String(body.checkOut || '').trim();
  if (body.overtimeHours !== undefined) record.overtimeHours = n(body.overtimeHours);
  if (body.note !== undefined) record.note = String(body.note || '').trim();
  record.updatedBy = req.user?.name || req.user?.email || '';

  await record.save();
  await record.populate('employee', 'name employeeId department');
  return res.json({ success: true, data: record });
}));

router.delete('/attendance/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const record = await Attendance.findByIdAndDelete(req.params.id);
  if (!record) return res.status(404).json({ success: false, error: 'Attendance record not found' });
  return res.json({ success: true, message: 'Attendance record deleted successfully' });
}));

// -------------------------------------------------------------
// LEAVES CRUD
// -------------------------------------------------------------

router.get('/leaves', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.leaveType) filter.leaveType = req.query.leaveType;
  if (req.query.employee && mongoose.Types.ObjectId.isValid(req.query.employee)) {
    filter.employee = req.query.employee;
  }

  if (!wantsPagination(req)) {
    const leaves = await Leave.find(filter)
      .populate('employee', 'name employeeId department')
      .sort({ startDate: -1, createdAt: -1, _id: -1 })
      .lean();
    return res.json({ success: true, data: leaves });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await Leave.find(filter)
    .populate('employee', 'name employeeId department')
    .sort({ startDate: -1, createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

router.get('/leaves/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id)
    .populate('employee', 'name employeeId department')
    .lean();
  if (!leave) return res.status(404).json({ success: false, error: 'Leave record not found' });
  return res.json({ success: true, data: leave });
}));

router.post('/leaves', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const employeeId = body.employee?._id || body.employee?.id || body.employee;

  if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
    return res.status(400).json({ success: false, error: 'Valid employee is required' });
  }

  const employee = await Employee.findById(employeeId);
  if (!employee) return res.status(404).json({ success: false, error: 'Employee not found' });

  if (!body.startDate || !body.endDate) {
    return res.status(400).json({ success: false, error: 'Start date and end date are required' });
  }
  if (!body.reason || !String(body.reason).trim()) {
    return res.status(400).json({ success: false, error: 'Leave reason is required' });
  }

  const leave = new Leave({
    employee: employee._id,
    leaveType: body.leaveType || 'Casual',
    startDate: new Date(body.startDate),
    endDate: new Date(body.endDate),
    totalDays: n(body.totalDays),
    status: body.status || 'Pending',
    reason: String(body.reason).trim(),
    approvedBy: String(body.approvedBy || '').trim(),
    decisionNote: String(body.decisionNote || '').trim(),
    createdBy: req.user?.name || req.user?.email || '',
    updatedBy: req.user?.name || req.user?.email || '',
  });

  await leave.save();
  await leave.populate('employee', 'name employeeId department');
  return res.status(201).json({ success: true, data: leave });
}));

router.put('/leaves/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  if (!leave) return res.status(404).json({ success: false, error: 'Leave record not found' });

  const body = req.body || {};
  const employeeId = body.employee?._id || body.employee?.id || body.employee;
  if (employeeId && mongoose.Types.ObjectId.isValid(employeeId)) {
    leave.employee = employeeId;
  }
  if (body.leaveType !== undefined) leave.leaveType = body.leaveType;
  if (body.startDate !== undefined) leave.startDate = new Date(body.startDate);
  if (body.endDate !== undefined) leave.endDate = new Date(body.endDate);
  if (body.totalDays !== undefined) leave.totalDays = n(body.totalDays);
  if (body.status !== undefined) leave.status = body.status;
  if (body.reason !== undefined) leave.reason = String(body.reason).trim();
  if (body.approvedBy !== undefined) leave.approvedBy = String(body.approvedBy || '').trim();
  if (body.decisionNote !== undefined) leave.decisionNote = String(body.decisionNote || '').trim();
  leave.updatedBy = req.user?.name || req.user?.email || '';

  await leave.save();
  await leave.populate('employee', 'name employeeId department');
  return res.json({ success: true, data: leave });
}));

router.delete('/leaves/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const leave = await Leave.findByIdAndDelete(req.params.id);
  if (!leave) return res.status(404).json({ success: false, error: 'Leave record not found' });
  return res.json({ success: true, message: 'Leave record deleted successfully' });
}));

// -------------------------------------------------------------
// PAYROLL CRUD
// -------------------------------------------------------------

router.get('/payroll', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.month) filter.month = String(req.query.month).trim();
  if (req.query.status) filter.status = req.query.status;
  if (req.query.employee && mongoose.Types.ObjectId.isValid(req.query.employee)) {
    filter.employee = req.query.employee;
  }

  if (!wantsPagination(req)) {
    const rows = await Payroll.find(filter)
      .populate('employee', 'name employeeId department basicSalary')
      .sort({ month: -1, createdAt: -1, _id: -1 })
      .lean();
    return res.json({ success: true, data: rows });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await Payroll.find(filter)
    .populate('employee', 'name employeeId department basicSalary')
    .sort({ month: -1, createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

router.get('/payroll/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const record = await Payroll.findById(req.params.id)
    .populate('employee', 'name employeeId department basicSalary')
    .lean();
  if (!record) return res.status(404).json({ success: false, error: 'Payroll record not found' });
  return res.json({ success: true, data: record });
}));

router.post('/payroll', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const employeeId = body.employee?._id || body.employee?.id || body.employee;

  if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
    return res.status(400).json({ success: false, error: 'Valid employee is required' });
  }

  const employee = await Employee.findById(employeeId);
  if (!employee) return res.status(404).json({ success: false, error: 'Employee not found' });

  const month = String(body.month || new Date().toISOString().slice(0, 7)).trim();

  const record = new Payroll({
    employee: employee._id,
    month,
    basicSalary: n(body.basicSalary || employee.basicSalary),
    allowances: n(body.allowances),
    overtimePay: n(body.overtimePay),
    bonus: n(body.bonus),
    deductions: n(body.deductions),
    status: body.status || 'Draft',
    paymentMethod: body.paymentMethod || 'Cash',
    paymentDate: body.paymentDate ? new Date(body.paymentDate) : null,
    referenceNo: String(body.referenceNo || '').trim(),
    note: String(body.note || '').trim(),
    createdBy: req.user?.name || req.user?.email || '',
    updatedBy: req.user?.name || req.user?.email || '',
  });

  await record.save();
  await record.populate('employee', 'name employeeId department basicSalary');
  return res.status(201).json({ success: true, data: record });
}));

router.put('/payroll/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const record = await Payroll.findById(req.params.id);
  if (!record) return res.status(404).json({ success: false, error: 'Payroll record not found' });

  const body = req.body || {};
  const employeeId = body.employee?._id || body.employee?.id || body.employee;
  if (employeeId && mongoose.Types.ObjectId.isValid(employeeId)) {
    record.employee = employeeId;
  }
  if (body.month !== undefined) record.month = String(body.month).trim();
  if (body.basicSalary !== undefined) record.basicSalary = n(body.basicSalary);
  if (body.allowances !== undefined) record.allowances = n(body.allowances);
  if (body.overtimePay !== undefined) record.overtimePay = n(body.overtimePay);
  if (body.bonus !== undefined) record.bonus = n(body.bonus);
  if (body.deductions !== undefined) record.deductions = n(body.deductions);
  if (body.status !== undefined) record.status = body.status;
  if (body.paymentMethod !== undefined) record.paymentMethod = body.paymentMethod;
  if (body.paymentDate !== undefined) record.paymentDate = body.paymentDate ? new Date(body.paymentDate) : null;
  if (body.referenceNo !== undefined) record.referenceNo = String(body.referenceNo || '').trim();
  if (body.note !== undefined) record.note = String(body.note || '').trim();
  record.updatedBy = req.user?.name || req.user?.email || '';

  await record.save();
  await record.populate('employee', 'name employeeId department basicSalary');
  return res.json({ success: true, data: record });
}));

router.delete('/payroll/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const record = await Payroll.findByIdAndDelete(req.params.id);
  if (!record) return res.status(404).json({ success: false, error: 'Payroll record not found' });
  return res.json({ success: true, message: 'Payroll record deleted successfully' });
}));

module.exports = router;
