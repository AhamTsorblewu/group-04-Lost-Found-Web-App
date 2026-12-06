const User = require("../models/user")
const bcrypt=require('bcrypt')


module.exports.register = async (req,res)=>{
  try {
     
    const {  password ,name ,programme,phone ,email , studentId} = req.body;

if ( !password || !name || !programme || !phone || !email   || !studentId){
    return res.status(400).json({ message: "All fields are required" });
}

  const user = await User.findOne({ email });
  if (user){
    return res.status(400).json({ message: "User already exists" });
  }
  
  const hashedPassword = await bcrypt.hash(password, 10);

  const register= new User({
    password : hashedPassword,
    name,
    role:"user",
    programme,
    phone,
    email,
    studentId
  });

 if (register){
  return res.status(201).json({ message: "User registered successfully", register });
 }
 else{
  return res.status(400).json({ message: "User not registered" });
 }     
  } catch (error) {
    console.log(error.message);
    return res.status(500).json({ message: "Internal Server Error" });
    
  }
}

module.exports.login=async(req,res)=>{
  try {

 const{ email ,password}=req.body;

 if (!email || !password) {
  return res.status(400).json({ message: "All fields are required" });
 }

 const user = await User.findOne({ email });
 if (!user){
  return res.status(400).json({ message: "User not found" });
 }

 const isPasswordValid = await bcrypt.compare(password, user.password);
 if (!isPasswordValid){
  return res.status(400).json({ message: "Invalid password" });
 }

 const token = jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:"12h"});
 res.cookie("token",token,{httpOnly:true,maxAge:24*60*60*1000});
 return res.status(200).json({ message: "User logged in successfully", token });  
  } catch (error) {
    return res.status(500).json({ message: "Internal Server Error" });
    
  }
}

module.exports.logout = async(req,res)=>{
  try {
    res.clearCookie("token");
    return res.status(200).json({ message: "User logged out successfully" });
  } catch (error) {
    console.log(error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}


module.exports.getAllUsers=async(req,res)=>{
  try {
    const users=await User.find();
    return res.status(200).json({ message: "Users fetched successfully", users });
  } catch (error) {
    console.log(error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

  module.exports.CreateAdmin=async(req,res)=>{
    try {
      const{name,programme ,email,phone }=req.body;


if(!name || !programme || email || phone ){
  return res.status(400).json({message:"All areas are required  "})
}
  const PendingAdmin= await User.findOne(email);

  if (PendingAdmin){
    return res.status(400).json({message:"User already exits "})
  }

 const hashedPassword = await bcrypt.hash(password, 10);

  const Admin= await User.create({
 password : hashedPassword,
    name,
    role:"admin",
    programme,
    phone,
    email,
  })

  if(Admin){
    return res.status(201).json({message:"Admin Created Succesfully",Admin:name,programme , email ,phone })}}

   catch (error) {
      return res.status(500).json({message:" internal server error "})      
    }
  }

module.export.login=async(req,res)=>{

try{

const {email, password}=req.body;








}catch(error){



}





}


module.exports