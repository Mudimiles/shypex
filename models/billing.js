const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ImageSchema = new Schema({
    url: String,
    filename: String
});

ImageSchema.virtual('thumbnail').get(function () {
    return this.url.replace('/upload', '/upload/w_100');
});



const billingSchema = new mongoose.Schema({
    // title: String,
    amount: Number,
    description: String,
    reason: String,
    target: {
        type: String,
        required: true,
        enum: ['Shipment', 'Quote']
    },
    targetId: String,
    date: {
        type: Date,
        required: true,
        default: Date.now
    },
    status: {
        type: String,
        required: true,
        default: 'Unpaid',
        enum: ['Unpaid', 'Pending', 'Paid', 'Expired']
    },
    validateUser: {type: Schema.Types.ObjectId, ref: 'Users'},
})


module.exports = mongoose.model('Billing', billingSchema);