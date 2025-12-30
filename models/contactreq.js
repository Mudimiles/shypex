const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const contactreqSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        default: Date.now
    },
    status: {
        type: String,
        required: true,
        default: 'Unattended To',
        enum: ['Unattended To', 'Attended To']
    },
    firstname: String,
    lastname: String,
    category: String,
    email: String,
    subject: String,
    message: String,
   
})




module.exports = mongoose.model('ContactReq', contactreqSchema);