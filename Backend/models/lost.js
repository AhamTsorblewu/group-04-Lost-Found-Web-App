const mongoose=require("mongoose");

const lostSchema=new mongoose.Schema({
    title:{
        type: String,
        required: true,
    },
    description:{
        type: String,
        required: true,
    },
    category:{
        type: String,
        required: true,
    },
    location:{
        type: String,
        required: true,
    },
    lostItem:{
        type: String,
        required: true,
    },
    lostItemImage:{
        type: String,
        required: true,
    },
    lostItemDescription:{
        type: String,
        required: true,
    },
    date:{
        type: String,
        required: true,
    },
    time:{
        type: String,
        required: true,
    },
    status:{
        type: String,
        default: "pending",
    },
    userId:{
        type: String,
        required: true,
    },
    claims:[
        {
            userId:String,
            name:String,
            phone:String,
            email:String,
            claimDate:String,
            claimTime:String,
            claimDescription:String,
            status:String,
        }
    ]



});

module.exports=mongoose.model("Lost",lostSchema);