const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ImageSchema = new Schema({
    url: String,
    filename: String
});

ImageSchema.virtual('thumbnail').get(function () {
    return this.url.replace('/upload', '/upload/w_100');
});



const addressSchema = new mongoose.Schema({
    title: String,
    name: String,
    country: String,
    state: String,
    city: String,
    address: String,
    zipcode: String,
    phonenumber: String,
    email: String,
    status: {
        type: String,
        required: true,
        default: 'Others',
        enum: ['Others', 'Default']
    },
    validateUser: {type: Schema.Types.ObjectId, ref: 'Users'},
})

module.exports = mongoose.model('Address', addressSchema);