const mongoose = require("mongoose");
// the user credentials//
const userSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    programme:{
        type: String,
        required:true,
    },
    role:{type:String,
        required:true,
        default:"user",
        enum:["user","admin"]
    },
    phone:{
        type: String,
        required: true,
    },
    studentId:{
        type: String,
        required: true,
    },
    password: {
        type: String,
        required: true
    }
});

module.exports = mongoose.model("User", userSchema);