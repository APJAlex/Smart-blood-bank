const express = require('express');
const router = express.Router();
const Blood = require('../models/Blood');
const User = require('../models/User');

// Get all available blood units
router.get('/available', async (req, res) => {
    try {
        const blood = await Blood.find({ status: 'available' }).populate('donorId', 'fullName email phone');
        res.json(blood);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get blood by type
router.get('/type/:bloodType', async (req, res) => {
    try {
        const { bloodType } = req.params;
        const blood = await Blood.find({ bloodType, status: 'available' }).populate('donorId', 'fullName email phone');
        res.json(blood);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Add blood units (by donor)
router.post('/donate', async (req, res) => {
    const { donorId, bloodType, quantity, expiryDate } = req.body;

    try {
        // Validate user exists
        const user = await User.findById(donorId);
        if (!user) {
            return res.status(404).json({ msg: 'User not found' });
        }

        // Create new blood entry
        const blood = new Blood({
            bloodType,
            quantity,
            expiryDate,
            donorId,
            status: 'available'
        });

        await blood.save();
        res.status(201).json({
            msg: 'Blood donation recorded successfully',
            blood
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Request blood (by hospital/patient)
router.post('/request', async (req, res) => {
    const { hospitalId, bloodType, quantity } = req.body;

    try {
        // Validate hospital/patient exists
        const user = await User.findById(hospitalId);
        if (!user) {
            return res.status(404).json({ msg: 'User not found' });
        }

        // Find available blood
        const blood = await Blood.findOne({ 
            bloodType, 
            status: 'available',
            quantity: { $gte: quantity }
        });

        if (!blood) {
            return res.status(404).json({ msg: 'Insufficient blood available' });
        }

        // Update blood status
        blood.quantity -= quantity;
        if (blood.quantity === 0) {
            blood.status = 'used';
        }
        await blood.save();

        res.json({
            msg: 'Blood request approved',
            blood,
            donatedBy: blood.donorId
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get blood inventory statistics
router.get('/stats', async (req, res) => {
    try {
        const stats = await Blood.aggregate([
            { $match: { status: 'available' } },
            { $group: {
                _id: '$bloodType',
                totalQuantity: { $sum: '$quantity' },
                units: { $sum: 1 }
            }},
            { $sort: { _id: 1 } }
        ]);

        res.json(stats);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get total donations count
router.get('/donations/count', async (req, res) => {
    try {
        const totalDonations = await Blood.countDocuments({ status: { $in: ['available', 'used', 'reserved'] } });
        const totalQuantity = await Blood.aggregate([
            { $group: { _id: null, total: { $sum: '$quantity' } } }
        ]);

        res.json({
            totalDonations: totalDonations,
            totalQuantity: totalQuantity[0]?.total || 0
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get total requests count
router.get('/requests/count', async (req, res) => {
    try {
        const totalRequests = await Blood.countDocuments({ status: 'used' });
        const requestedQuantity = await Blood.aggregate([
            { $match: { status: 'used' } },
            { $group: { _id: null, total: { $sum: '$quantity' } } }
        ]);

        res.json({
            totalRequests: totalRequests,
            requestedQuantity: requestedQuantity[0]?.total || 0
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
