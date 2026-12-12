const express=require('express')
const bodyparser=require('body-parser')
const cors =require('cors')
const mongoose=require('mongoose')

const app=express();

app.use(cors({ origin: process.env.FRONTEND_URL || true }));
app.use(bodyparser.json({limit:'6mb'}))
const customerroutes=require("./routes/customer");
const routesroute=require("./routes/route");
const bookingroute=require("./routes/booking")
const notificationroute=require("./routes/notification");
const reviewroute=require("./routes/review");
const communityroute=require("./routes/community");
const plannerroute=require("./routes/planner");
const notifier=require("./services/notifier");
app.use(bookingroute)
app.use(notificationroute)
app.use(reviewroute)
app.use(communityroute)
app.use(plannerroute)
app.use(routesroute)
app.use(customerroutes)

const DBURL = process.env.MONGODB_URI || "mongodb+srv://admin:admin@tedbus.vqk1yid.mongodb.net/?retryWrites=true&w=majority&appName=tedbus"
mongoose.connect(DBURL)
.then(()=> {console.log("Mongodb connected"); notifier.startWorkers()})
.catch(err=> console.error('Mongodb connection error:' ,err))

// central error handler (async route errors are forwarded here)
app.use((err,req,res,next)=>{
    console.error(err);
    res.status(500).json({error:'internal_server_error'});
});

app.get('/',(req,res)=>{
    res.send('Hello , Ted bus is working')
})

const PORT = process.env.PORT || 5000
app.listen(PORT,()=>{
    console.log(`server is running on port ${PORT}`)
})
