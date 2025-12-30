const express = require('express');
const router = express.Router();
const Shipment = require('../models/shipment');
const ShipmentUpdates = require('../models/shipmentupdates');
const Quote = require('../models/quote');
// const ContactReq = require('../models/contactreq');
const nodemailer = require("nodemailer");
const fs = require("fs");
const ejs = require("ejs")





router.get('/logistics', async(req, res) => {
    res.render("logistics")
})

router.get('/services', async(req, res) => {
    res.render("services")
})

router.get('/contact', async(req, res) => {
    res.render("contact")
})

router.get('/about', async(req, res) => {
    res.render("aboutus")
})

router.get('/landtransport', async(req, res) => {
    res.render("landtransport")
})

router.get('/airfreight', async(req, res) => {
    res.render("airfreight")
})

router.get('/seafreight', async(req, res) => {
    res.render("seafreight")
})

router.get('/warehousing', async(req, res) => {
    res.render("warehousing")
})

router.get('/shipment/:id', async(req, res) => {
    const shipment = await Shipment.findById(req.params.id);
    res.render("shipmenttracked", {shipment})
})

router.get('/quote', async(req, res) => {
    res.render("quotes")
})

// router.post('/quote', async(req, res) => {
//     const quote = new Quote(req.body);
//     await quote.save();
//     console.log(quote);
//     var transporter = nodemailer.createTransport({
//         host: process.env.HOST,
//         service: process.env.SERVICE,
//         port: 587,
//         secure: true,
//         auth: {
//             user: process.env.USER,
//             pass: process.env.PASS,
//         },
//     });

//     const message = `Good Day,` + 
//     ` \n Your quote has been successfully submitted.` +
//     ` \n You will get a reply soon.` +
//     ` \n Thank you for choosing Shypex!`;
    
//     ejs.renderFile("views/sendmail.ejs", {mail: message, subject: "QUOTE SUBMITTED"},function (err, data) {
//     if (err) {
//         console.log(err);
//     } else {
//         var mainOptions = {
//             from: process.env.USER,
//             to: req.body.contactemail,
//             subject: "QUOTE SUBMITTED",
//             html: data
//         };
//         console.log("html data ======================>", mainOptions.html);
//         transporter.sendMail(mainOptions, function (err, info) {
//             if (err) {
//                 console.log(err);
//             } else {
//                 console.log('Message sent: ' + info.response);
//             }
//         });
//     }
//     });
//     req.flash('success', 'Successfully submitted quote, please check your email!')
//     res.redirect('/quote');
// });

router.get('/trackshipment', async (req, res) => {
    res.render('track')
});

router.post('/trackshipment', async(req, res) => {
    const { trackingnumber } = req.body;
    const shipment = await Shipment.findOne({trackingnumber: trackingnumber}).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } } });
    if (shipment) {
        res.redirect(`/track/shipment/${shipment.trackingnumber}`);
    } else {
        req.flash('error', 'No shipment found for given tracking number!');
        res.render('shipmentnull')
    }
});


router.get('/track/shipment/:id', async (req, res) => {
    const shipment = await Shipment.findOne({trackingnumber: req.params.id}).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } } });

    if (shipment) {
        res.render('shipmenttracked', {shipment})
    } else {
        res.render('shipmentnull')
    }
    
});


module.exports = router;