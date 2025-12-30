//NPM Dependencies//
const express = require('express');
const router = express.Router();
const Users = require('../models/users');
const Transaction = require('../models/transaction');
const Notification = require('../models/notification');
const Depositmethods = require('../models/depositmethod');
const Shipment = require('../models/shipment');
const ShipmentUpdates = require('../models/shipmentupdates');
const Quote = require('../models/quote');
// const ContactReq = require('../models/contactreq');
// const Reviews = require('../models/reviews');
const Address = require('../models/address');
const Billing = require('../models/billing');

const passport = require('passport');
const nodemailer = require("nodemailer");
const {sendEmail, welcomeMail, otpMail, emailActMail, passwordResetMail, verifyMail, acctVerifiedMail, depositMail, openInvestmentMail, endInvestmentMail} = require("../utils/sendEmail");
const fs = require("fs");
const ejs = require("ejs");
const multer  = require('multer');
const { storage, cloudinary } = require('../cloudinary');
const upload = multer({ storage });
const bcrypt = require('bcrypt');
const axios = require('axios');
const { constants } = require('fs/promises');
const moment = require('moment-timezone');
require('moment-timezone/data/packed/latest.json');
const crypto = require("crypto");
const Recaptcha = require('express-recaptcha').RecaptchaV2;
//End of NPM Dependencies//


//Javascript Time and Date Setup//
// const today = new Date();
// const date = today.getFullYear()+'-'+(today.getMonth()+1)+'-'+today.getDate();
// const hours = today.getHours() > 12 ? today.getHours() - 12 : today.getHours();
// const time = hours + ":" + today.getMinutes() + ":" + today.getSeconds();
// const ampm = today.getHours() >= 12 ? 'PM' : 'AM';
// const dateTime = date+' '+time+ ' ' + ampm;
//End of Javascript Time and Date Setup//

//Middlewares//
const isLoggedIn = (req, res, next) => {
    if (!req.isAuthenticated()) {
        return res.redirect('/login')
    } 
    next();
}

const isClient = async(req, res, next) => {
    const { email, password } = req.body;
    const user = await Users.findOne({email});
    if (!user) {
        req.flash('error', 'Incorrect Username or Password!')
        return res.redirect('/login');
    } else if (user.role !== 'client') {
        req.flash('error', 'You do not have permission to access this route!')
        return res.redirect('/login')
    } 
    next();
}

const onlyClient = async(req, res, next) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    if (user.role !== 'client') {
        req.flash('error', 'You do not have permission to access this route!')
        return res.redirect('/')
    // } else if (user.acctstatus === 'Suspended') {
    //     req.logout();
    //     req.flash("error", "Your account was suspended! Please contact your account's manager.")
    //     return res.redirect('/login')
    } 
    next();
}

const checkAcct = async(req, res, next) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    if (user.acctstatus === 'Not Active') {
        req.flash("error", "Upload your I.D card to confirm your identity.")
        return res.redirect('/user/kyc')
    } else if (user.acctstatus === 'Suspended') {
        req.flash('error', 'Your account was suspended for violating a rule. Contact your account manager to lift suspension')
        return res.redirect('/user/account-suspended')
    }
    next();
}


// const confirmOTP = async(req, res, next) => {
//     const id = req.user.id;
//     const user = await Users.findById(id);
//     if (user.validateaccount !== 'Yes') {
//         return res.redirect('/verify_email')
//     } 
//     next();
// place on kyc and suspended acct route;
// }


const validateWithdrawal = async(req, res, next) => {
    const id = req.user.id;
    if (user.allowWithdrawal === 'No') {
        req.flash("error", "Your account is not yet enabled to withdraw, please contact your account's manager.")
        return res.redirect('/dashboard/withdrawal')
    } else if (user.acctstatus === 'Suspended') {
        req.flash("error", "Your account was recently suspended for violating one of our rules, please contact your account's manager or send a mail to us to lift the suspension before proceeding with your withdrawal.")
        return res.redirect('/dashboard/withdrawal')
    }
    next();
}
//End of Middlewares//
    

//Routes//

// const recaptcha = new Recaptcha('6Le1Y5QqAAAAAJctUe_bEnt897qvgpirCDXlqs2c', '6Le1Y5QqAAAAAK8WZJyn7j1-02kCMzeh6NlbB7kD');


router.get('/register', (req, res) => {
    
    res.render('signup');
});

const recaptcha = new Recaptcha('6LcdYcwqAAAAANr2PFrTMHc7OH1KnK6A1rtfxDvZ', '6LcdYcwqAAAAAKXQzaSrN3zd0C1J0xVSCXlvPQnr');


router.post('/register', recaptcha.middleware.verify, async(req, res) => {
    if (!req.recaptcha.error) { 
        try {
                const random8Numbers = Math.floor(20000000 + Math.random() * 54890765);
                const random4Numbers = Math.floor(2000 + Math.random() * 5489);

            const { email, country, state, city, address, zipcode, basecurrency, basecurrencysymbol, gender, firstname, lastname, phonenumber, password, confirmpassword } = req.body;
            
            const existingUser = await Users.findOne({email: email });

            if (existingUser) {
                req.flash('error', 'Email already in use. Please enter another email or sign in.');
                res.redirect('/register');
            } else {

                const registeredUser = new Users({
                    email, basecurrency, basecurrencysymbol, gender, firstname, lastname, phonenumber, confirmpassword, 
                    uid: random8Numbers, validationcode: random4Numbers
                });

                    if (confirmpassword == password) {

                        const hashedpassword = await bcrypt.hash(password, 12);
                        registeredUser.password = hashedpassword;


                        const newAddress = new Address({name: firstname + ' ' + lastname, email, phonenumber, country, state, city, address, zipcode, status: 'Default', validateUser: registeredUser});
                        registeredUser.addresses.push(newAddress)
                        await newAddress.save();

                        await registeredUser.save();

                        const subject = 'SIGNUP SUCCESS!!';
                        await welcomeMail(registeredUser.email, subject, registeredUser.firstname, random4Numbers);
                        req.login(registeredUser, err => {
                            if (err) return next(err);
                            req.flash('success', 'Welcome!!');
                            res.redirect('/dashboard');
                        })
                    } else {
                        req.flash('error', 'Password and Confirm Password does not match');
                        res.redirect('/register');
                    }    
                }   

        } catch (e) {
            req.flash('error', e.message);
            res.redirect('/register');
        }
    } else {
        req.flash('error', 'CAPTCHA verification failed. Please try again.');
        res.redirect(`/register`);
    }
 
});

router.get('/user/kyc', isLoggedIn, onlyClient, async(req, res) => {
    const id = req.user.id
    const user = await Users.findById(id)
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render("user/kyc", {user, unreadmsg})
})

router.put('/user/kyc', isLoggedIn, onlyClient, upload.fields([
    { name: 'verificationdocument', maxCount: 1 },
    { name: 'profilepicture', maxCount: 1 }
]),  async (req, res) => {
    const id = req.user.id; 
    // const {documenttype } = req.body;
    const {email, firstname, lastname, phonenumber, country, basecurrency, basecurrencysymbol, gender, documenttype} = req.body;
    // const update = { ...req.body };
    const update = {email, firstname, lastname, phonenumber, country, basecurrency, basecurrencysymbol, gender, documenttype, verificationstatus: 'Pending'}

    // const user = await Users.findByIdAndUpdate(id, {documenttype, verificationstatus: 'Pending'}, { runValidators: true, new: true })
    const user = await Users.findByIdAndUpdate(id, update, { runValidators: true, new: true })

    if (req.files['verificationdocument']) {
        user.verificationdocument = req.files['verificationdocument'].map(f => ({ url: f.path, filename: f.filename }));
    }

    if (req.files['profilepicture']) {
        user.profilepicture = req.files['profilepicture'].map(f => ({ url: f.path, filename: f.filename }));
    }

    await user.save();
    // const subject = 'USER VERIFICATION';
    // await verifyMail(user.email, subject, user.firstname);
    req.flash('success', 'Verification request submitted!')
    res.redirect('/user/kyc')
});

router.get('/user/account-suspended', isLoggedIn, onlyClient, async(req, res) => {
    const id = req.user.id
    const user = await Users.findById(id)
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    if (user.acctstatus === 'Suspended'){
        res.render("user/accountsuspended", {user, unreadmsg})
    } else {
        res.redirect('/dashboard')
    }
})

router.get('/login', async(req, res) => {
    res.render('signin');
});

router.post('/login', isClient, passport.authenticate('local', {failureFlash: true, failureRedirect: '/login'}), (req, res) => {
    req.flash('success', 'Successfully Logged In!');
    res.redirect('/dashboard');
})

router.get('/dashboard', isLoggedIn, onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    const allshipments = await Shipment.find({validateUser: user}).sort({date: -1});
    const pendingshipments = await Shipment.find({validateUser: user, shippingstatus: 'Pending'}).sort({date: -1});
    const shipmentsintransit = await Shipment.find({validateUser: user, shippingstatus: 'In Transit'}).sort({date: -1});
    const shipmentsonhold = await Shipment.find({validateUser: user, shippingstatus: 'On Hold'}).sort({date: -1});
    const shipmentscancelled = await Shipment.find({validateUser: user, shippingstatus: 'Cancelled'}).sort({date: -1});
    const shipmentsdelivered = await Shipment.find({validateUser: user, shippingstatus: 'Delivered'}).sort({date: -1});

     // 🧮 Prepare chart data (shipment status summary)
    const shipmentSummary = {
        Delivered: shipmentsdelivered.length,
        "In Transit": shipmentsintransit.length,
        Pending: pendingshipments.length,
        "On Hold": shipmentsonhold.length,
        Cancelled: shipmentscancelled.length
    };

    // const primaryaddress = await Address.findOne({title: 'Address 1'});
    const primaryaddress = await Address.findOne({status: 'Default'});

    const billings = await Billing.find({validateUser: user}).sort({date: -1});
    const limitedbillings = await Billing.find({validateUser: user}).sort({date: -1}).limit(4);
    const limitedshipments = await Shipment.find({validateUser: user}).sort({date: -1}).limit(4);

    const unpaidbills = await Billing.find({validateUser: user, status: 'Unpaid'});

    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render('user/dashboard', {user, limitedbillings, unpaidbills, primaryaddress, limitedshipments, allshipments, pendingshipments, shipmentsintransit, shipmentscancelled, shipmentsonhold, shipmentsdelivered, billings, shipmentSummary: JSON.stringify(shipmentSummary), unreadmsg});
});

router.get('/api/country-coords', async (req, res) => {
  const { country } = req.query;
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?country=${country}&format=json&limit=1`);
    const data = await response.json();
    res.json(data);
    // console.log(data)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch coordinates' });
  }
});

router.get("/api/geocode", async (req, res) => {
  const query = req.query.q;
  if (!query) return res.status(400).json({ error: "Missing query" });

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Shypex/1.0 (info@shypex.com)",
        "Accept-Language": "en"
      }
    });

    if (!response.ok) throw new Error(`Nominatim error: ${response.status}`);

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Geocoding proxy error:", error);
    res.status(500).json({ error: "Failed to fetch geocode data" });
  }
});



router.get('/user/settings', isLoggedIn, onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id
    const user = await Users.findById(id)
    const addresses = await Address.find({validateUser: user});
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render("user/settings", {user, addresses, unreadmsg})
})

router.get('/user/security', isLoggedIn, onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id
    const user = await Users.findById(id)
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render("user/security", {user, unreadmsg})
})

router.put('/user/changepassword', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id)
    const {currentpassword, password, confirmpassword} = req.body;

    const validPassword = await bcrypt.compare(currentpassword, user.password);
    if(validPassword) {
        if(password === confirmpassword) {
            const hashedpassword = await bcrypt.hash(password, 12);
            await user.updateOne({password: hashedpassword, confirmpassword: confirmpassword}, { runValidators: true, new: true })

            req.login(user, function(err) {
                if (err) return next(err);
                req.flash('success', 'Password Changed!');
                res.redirect('/dashboard');
            })
        } else {
            req.flash('error', 'Passwords do not match.')
            res.redirect(`/user/changepassword`)
        }
    } else {
        req.flash('error', 'Incorrect Password.')
        res.redirect(`/user/changepassword`)
    }
});

router.get('/user/profile', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render('user/accountprofile', {user, unreadmsg});
});

router.put('/user/edit-profile', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const {firstname, lastname, middlename, email, age, dob, phonenumber, gender} = req.body;
    const user = { ...req.body };
    const saveUser = await Users.findByIdAndUpdate(id, user, { runValidators: true, new: true })
    req.flash('success', 'Successfully Updated Profile!')
    res.redirect(`/user/profile`);
});

router.get('/user/address', isLoggedIn, onlyClient, checkAcct, async (req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id).populate('addresses');
    const addresses = await Address.find({ validateUser: user });

    // Sort addresses so that 'Default' appears first
    addresses.sort((a, b) => (a.status === 'Default' ? -1 : 1));
    const unreadmsg = await Notification.find({ validateUser: user, status: 'Unread' });
    res.render("user/address", { user, addresses, unreadmsg });
});


router.put('/user/edit-address/:id', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.params.id;
    const {name, email, phonenumber, country, state, city, zipcode, address} = req.body;
    const updateAddress = { ...req.body };
    const saveAddress = await Address.findByIdAndUpdate(id, updateAddress, { runValidators: true, new: true });
    req.flash('success', 'Successfully Updated Address!')
    res.redirect(`/user/address`);
});

router.post('/user/add-address', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    const addresses = await Address.find({validateUser: user});
    
    const {name, email, phonenumber, country, state, city, zipcode, address} = req.body;

    const newAddress = new Address({name, email, phonenumber, country, state, city, address, zipcode, status: 'Others', validateUser: user});
    user.addresses.push(newAddress)
    await newAddress.save();
    await user.save();

    req.flash('success', 'Address added!')
    res.redirect(`/user/address`);
});

router.put('/user/default-address/:id', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.params.id;
    const user = await Users.findById(req.user.id);
    const defaultaddress = await Address.findOneAndUpdate({validateUser: user, status: 'Default'}, {status: 'Others'}, { runValidators: true, new: true });
    const newdefaultaddress = await Address.findByIdAndUpdate(id, {status: 'Default'}, { runValidators: true, new: true });
    req.flash('success', 'Default Address Changed!')
    // console.log(defaultaddress + newdefaultaddress)
    res.redirect(`/user/address`);
});

router.delete('/user/delete-address/:id', isLoggedIn,  onlyClient, checkAcct, async (req, res) => {
    const id = req.params.id;
    const userId = req.user.id;
    const targetAddress = await Address.findById(id)
    
    if (!targetAddress) {
        req.flash('error', 'Address does not exist!');
        return res.redirect('/user/address');
    }

    if (targetAddress.status === 'Default') {
        req.flash('error', 'Cannot delete default address');
        return res.redirect('/user/address');
    }
    
    await targetAddress.deleteOne();

    await Users.findByIdAndUpdate(userId, {
      $pull: { addresses: id },
    });

    req.flash('success', 'Address deleted!')
    res.redirect(`/user/address`);
});


router.put('/verify/:id', isLoggedIn, onlyClient, upload.array('verificationdocument'), async (req, res) => {
    const id = req.user.id; 
    const {documenttype } = req.body;
    const user = await Users.findByIdAndUpdate(id, {documenttype, verificationstatus: 'Pending'}, { runValidators: true, new: true })
    user.verificationdocument =  req.files.map(f => ({url: f.path, filename: f.filename}))
    await user.save();
    const subject = 'USER VERIFICATION';
    await verifyMail(user.email, subject, user.firstname);
    req.flash('success', 'Successfully Submitted Document!')
    res.redirect('/dashboard')
});

router.put('/upload-profile-picture', isLoggedIn, onlyClient,  upload.array('profilepicture'), async (req, res) => {
    const id = req.user.id;
    const {profilepicture } = req.body;
    const user = await Users.findByIdAndUpdate(id, {profilepicture}, { runValidators: true, new: true })
    user.profilepicture = req.files.map(f => ({url: f.path, filename: f.filename}))
    await user.save();
    req.flash('success', 'Successfully Uploaded Profile Picture!')
    res.redirect('/user/profile')
});

router.put('/delete-profile-picture', isLoggedIn, onlyClient,  upload.array('profilepicture'), async (req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id)
    for (let filename of user.profilepicture) {
        await cloudinary.uploader.destroy(filename);
    }
    await user.updateOne({ $pull: { profilepicture: { } } })
    await user.save();
    req.flash('success', 'Successfully Deleted Profile Picture!')
    res.redirect('/user/profile')
});

router.get('/notifications', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id)
    const msg = await Notification.find({validateUser: user}).sort({notificationdate: -1});
    const openedmsg = await Notification.find({validateUser: user, status: 'Read'})
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render('user/notification', {user, unreadmsg, msg, openedmsg, unreadmsg});
});

router.get('/dashboard/notification/:id', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    const notification = await Notification.findById(req.params.id);
    if (notification.status === 'Unread') {
        await notification.updateOne({status: 'Read'}, { runValidators: true, new: true });
    }
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render('user/notificationshow', {user, unreadmsg, notification});
});

router.get('/dashboard/shipments', isLoggedIn, onlyClient, checkAcct, async (req, res) => {
  const id = req.user.id;
  const user = await Users.findById(id);

  // Pagination setup
  const perPage = 12;
  const page = parseInt(req.query.page) || 1;

  // Main query
  const totalCount = await Shipment.countDocuments({ validateUser: user });
  const allshipments = await Shipment.find({ validateUser: user })
    .sort({ date: -1 })
    .skip((page - 1) * perPage)
    .limit(perPage);

  const totalPages = Math.ceil(totalCount / perPage);

  const deliveredshipments = await Shipment.find({
    validateUser: user,
    shippingstatus: 'Delivered',
  }).sort({ date: -1 });

  const addresses = await Address.find({ validateUser: user });
  addresses.sort((a, b) => (a.status === 'Default' ? -1 : 1));

  const unreadmsg = await Notification.find({
    validateUser: user,
    status: 'Unread',
  });

  res.render('user/shipments', {
    user,
    allshipments,
    deliveredshipments,
    addresses,
    unreadmsg,
    currentPage: page,
    totalPages,
  });
});


router.post('/dashboard/quote', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);

    const { sendercountry, sendername, senderaddress, senderzipcode, sendercity, senderstate, senderemail, senderphonenumber, 
        receivercountry, receivername, receiveraddress, receiverzipcode, receivercity, receiverstate, receiveremail, receiverphonenumber, 
        pickuptype, pickupcountry, pickupname, pickupaddress, pickupzipcode, pickupcity, pickupstate, pickupemail, pickupphonenumber, 
        packagetype, packageweight, packagelength, packagewidth, packageheight, 
        shippingtype
    } = req.body;
        
    const quote = { sendercountry, sendername, senderaddress, senderzipcode, sendercity, senderstate, senderemail, senderphonenumber, 
        receivercountry, receivername, receiveraddress, receiverzipcode, receivercity, receiverstate, receiveremail, receiverphonenumber, 
        pickuptype, pickupcountry, pickupname, pickupaddress, pickupzipcode, pickupcity, pickupstate, pickupemail, pickupphonenumber, 
        packagetype, packageweight, packagelength, packagewidth, packageheight, 
        shippingtype, status: 'Unattended To', username: user.firstname + ' ' + user.lastname, userId: user.id, validateUser: user
    } 

    const newquote = new Quote(quote);
    await newquote.save();
    
    const notificationTitle = "Quote Submitted";
    const notificationMsg = "Your quote has been successfully submitted. You will receive further updates once it has been reviewed.";
        
    const notification = new Notification({
        title: notificationTitle,
        message: notificationMsg,
        validateUser: user._id
    });
    
    await notification.save();
    user.notifications.push(notification._id);
    await user.save();

    req.flash('success', 'Quote Submitted! We will get back to you soon.')
    res.redirect(`/dashboard/view-quote/${newquote.id}`);
});

router.get('/dashboard/quote', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    const allquotes = await Quote.find({validateUser: user}).sort({date: -1});
    const addresses = await Address.find({ validateUser: user });
    addresses.sort((a, b) => (a.status === 'Default' ? -1 : 1));
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render('user/quotes', {user, allquotes, addresses, unreadmsg});
});

// router.get('/dashboard/view-quotes', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
//     const id = req.user.id;
//     const user = await Users.findById(id);
//     const allquotes = await Quote.find({validateUser: user}).sort({date: -1});
//     const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
//     res.render('user/quotes', {user, allquotes, unreadmsg});
// });

router.get('/dashboard/view-quote/:id', isLoggedIn,  onlyClient, checkAcct, async (req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    const quote = await Quote.findById(req.params.id);
     const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render('user/quotesview', {quote, user, unreadmsg})
});

router.delete('/dashboard/delete-quote/:id', isLoggedIn,  onlyClient, checkAcct, async (req, res) => {
    const  id  = req.params.id;
    const deletedQuote = await Quote.findByIdAndDelete(id);

    if (!deletedQuote) {
        req.flash('error', 'Quote not found!');
        return res.redirect('/dashboard/view-quotes');
    }

    req.flash('success', 'Quote deleted!')
    res.redirect('/dashboard/view-quotes')
});



router.post('/dashboard/trackshipment', async(req, res) => {
    const { trackingnumber } = req.body;
    const user = await Users.findById(req.user.id);
    const shipment = await Shipment.findOne({trackingnumber: trackingnumber}).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } } });
   
    if (!shipment) {
       req.flash('error', 'No shipment found for given tracking number!');
       return res.redirect(`/dashboard`);
    }
   
    if (shipment && shipment.validateUser === user) {
        res.redirect(`/dashboard/view-shipment/${shipment.id}`);
    } else {
        req.flash('error', 'You have no shipment for provided tracking number!');
        res.redirect(`/dashboard`);
    }
});

router.get('/dashboard/view-shipment/:id', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const user = await Users.findById(req.user.id);
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})    
    const shipment = await Shipment.findOne({trackingnumber: req.params.id}).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } } });
    
    if (shipment) {
        res.render('user/shipmentview', {user, shipment, unreadmsg});
    } else {
        req.flash('error', 'No shipment found for given tracking number!');
        res.redirect(`/dashboard`);
    }
});

router.get('/dashboard/billings', isLoggedIn, onlyClient, checkAcct, async (req, res) => {
  try {
    const id = req.user.id;
    const user = await Users.findById(id);

     // Pagination setup
    const perPage = 12;
    const page = parseInt(req.query.page) || 1;
    const totalCount = await Billing.countDocuments({ validateUser: user });
    const allbillings = await Billing.find({ validateUser: user })
        .sort({ date: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage);

    const totalPages = Math.ceil(totalCount / perPage);    
    const unreadmsg = await Notification.find({ validateUser: user, status: 'Unread' });
    res.render('user/billing', { user, allbillings, currentPage: page, totalPages, unreadmsg});

  } catch (err) {
    console.error('Error fetching billings:', err);
    req.flash('error', 'Failed to load billing information.');
    res.redirect('/dashboard');
  }
});

router.get('/dashboard/view-billing/:id', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const user = await Users.findById(req.user.id);
    const bill = await Billing.findById(req.params.id);
    const deposits = await Transaction.find({validateUser: user, transactionType: 'Bill Payment'}).sort({transactiondate: -1});
    const depositmethods  = await Depositmethods.find({});
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})    
    
    res.render('user/billingview', {user, bill, deposits, depositmethods, unreadmsg});
});

router.get('/api/depositmethods/:packagename', async (req, res) => {
    try {
      const depositmethod = await Depositmethods.findOne({depositmethodname: req.params.packagename});
      res.json(depositmethod);
    } catch (error) {
      console.error('Error fetching deposit method:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

router.post('/dashboard/pay-bill/:id', isLoggedIn, onlyClient, checkAcct, upload.array('transactionproof'), async(req, res) => {
    const id  = req.user.id;
    const user = await Users.findById(id);
    const bill = await Billing.findById(req.params.id);

    const {depositmethodname, depositaddress, amount, transactionproof} = req.body;
    const deposit = new Transaction({transactionmethod: depositmethodname, amount, transactionType: 'Bill Payment', companywallet: depositaddress, paymentstatus: 'Completed', narration: bill.id, validateUser: user, transactionproof});
    deposit.transactionproof =  req.files.map(f => ({url: f.path, filename: f.filename}))
    user.transaction.push(deposit);
    await deposit.save();
    await user.save()
    await bill.updateOne({status: 'Pending'}, { runValidators: true, new: true })
    
    req.flash('success', 'Please hold while we confirm your payment.')
    res.redirect(`/dashboard/billings`);
});

router.get('/dashboard/support', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
    res.render('user/support', {user, unreadmsg});
});




// router.get('/dashboard/deposit', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
//     const user = await Users.findById(req.user.id);
//     const deposits = await Transaction.find({validateUser: user, transactionType: 'Deposit'}).sort({transactiondate: -1});
//     const depositmethods  = await Depositmethods.find({});
//     const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
//     res.render('user/deposit', {user, unreadmsg, depositmethods, deposits });
// });

// router.post('/dashboard/deposit', isLoggedIn, onlyClient, checkAcct, upload.array('transactionproof'), async(req, res) => {
//     const id  = req.user.id;
//     const user = await Users.findById(id);
//         const today = new Date();
//         const date = today.getFullYear()+'-'+(today.getMonth()+1)+'-'+today.getDate();
//         const hours = today.getHours() > 12 ? today.getHours() - 12 : today.getHours();
//         const time = hours + ":" + today.getMinutes() + ":" + today.getSeconds();
//         const ampm = today.getHours() >= 12 ? 'PM' : 'AM';
//         const dateTime = date+' '+time+ ' ' + ampm;
//     const {depositmethodname, depositaddress, amount, transactionproof} = req.body;
//     const deposit = new Transaction({transactionmethod: depositmethodname, amount, transactiondate: dateTime, transactionType: 'Deposit', companywallet: depositaddress, paymentstatus: 'Completed', validateUser: user, transactionproof});
//     deposit.transactionproof =  req.files.map(f => ({url: f.path, filename: f.filename}))
//     user.transaction.push(deposit);
//     await deposit.save();
//     await user.save()
//     req.flash('success', 'Deposit receipt submitted. Please hold while we confirm your deposit.')
//     res.redirect(`/dashboard/deposit`);
// });

// router.get('/dashboard/deposits/payment/:id', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
//     const userid = req.user.id;
//     const transactionid = req.params.id;
//     const deposit = await Transaction.findById(transactionid);
//     const user = await Users.findById(userid);
//     const transactionMethod = deposit.transactionmethod;
//     const depositmethod  = await Depositmethods.findOne({depositmethodname: `${transactionMethod}`});
//     const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
//     res.render('user/payment', {user, unreadmsg, deposit, depositmethod});
// });

// router.get('/dashboard/deposits/upload/:id', isLoggedIn,  onlyClient, checkAcct, async(req, res) => {
//     const user = await Users.findById(req.user.id);
//     const deposit = await Transaction.findById(req.params.id);
//     const unreadmsg = await Notification.find({validateUser: user, status: 'Unread'})
//     res.render('user/depositupload', {user, unreadmsg, deposit});
// });



router.get('/logout', (req, res) => {
    req.logout((err) => {
        if (err) {
            // Handle the error if needed
            return next(err);
        }
        res.redirect('/login');
    });
});



module.exports = router;

//End of Routes//