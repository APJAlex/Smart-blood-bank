const mongoose = require('mongoose');

const bloodSchema = new mongoose.Schema({
    bloodType: { 
        type: String, 
        enum: ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
        required: true 
    },
    quantity: { 
        type: Number, 
        required: true,
        default: 0
    },
    unit: {
        type: String,
        enum: ['ml', 'units'],
        default: 'ml'
    },
    expiryDate: { 
        type: Date, 
        required: true 
    },
    donorId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User'
    },
    hospitalId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User'
    },
    status: {
        type: String,
        enum: ['available', 'reserved', 'used'],
        default: 'available'
    }
}, { timestamps: true });

module.exports = mongoose.model('Blood', bloodSchema);
