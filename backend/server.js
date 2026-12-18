
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const connectDB = require("./utils/config");
const Product = require("./models/Product");
const Order = require("./models/Order");
const ReturnRequest = require("./models/ReturnRequest");
const Ticket = require("./models/Ticket");
const User = require("./models/User");
const { protect, authorize } = require("./middleware/authMiddleware");

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// ========================================
// COMMON HELPERS
// ========================================

const isValidId = (id) => mongoose.isValidObjectId(id);

const isNonEmptyString = (value) =>
    typeof value === "string" && value.trim().length > 0;

const asyncError = (res, error, status = 500) => {
    console.error(error);
    return res.status(error.status || status).json({
        message: error.message || "Something went wrong"
    });
};

const createError = (message, status = 400) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const validateCredentials = ({ name, email, password }) => {
    if (!isNonEmptyString(name) ||
        !isNonEmptyString(email) ||
        !isNonEmptyString(password)) {
        throw createError("Name, email and password are required");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw createError("Invalid email address");
    }

    if (password.length < 6) {
        throw createError("Password must contain at least 6 characters");
    }
};

const rollbackStock = async (deductedItems) => {
    for (const item of deductedItems) {
        await Product.updateOne(
            { _id: item.productId },
            { $inc: { stock: item.quantity } }
        );
    }
};

const restoreOrderStock = async (order) => {
    for (const item of order.items) {
        await Product.updateOne(
            { _id: item.product },
            { $inc: { stock: item.quantity } }
        );
    }
};

// ========================================
// SERVER HEALTH
// ========================================

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "ShopSphere Backend is Running!"
    });
});

// ========================================
// PRODUCTS
// ========================================

// GET ALL PRODUCTS
app.get("/api/products", async (req, res) => {
    try {
        const products = await Product.find();
        res.status(200).json(products);
    } catch (error) {
        asyncError(res, error);
    }
});

// GET SINGLE PRODUCT
app.get("/api/products/:id", async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.status(200).json(product);
    } catch (error) {
        asyncError(res, error);
    }
});

// ADD PRODUCT
app.post("/api/products", protect, authorize("admin"), async (req, res) => {
    try {
        const product = await Product.create(req.body);
        res.status(201).json(product);
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// UPDATE PRODUCT
app.put("/api/products/:id", protect, authorize("admin"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const allowedFields = [
            "name", "description", "price", "category",
            "image", "emoji", "stock", "rating",
            "featured", "bestseller", "isNew", "offer"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        const product = await Product.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json(product);
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// DELETE PRODUCT
app.delete("/api/products/:id", protect, authorize("admin"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const product = await Product.findByIdAndDelete(req.params.id);

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json({ message: "Product deleted successfully" });
    } catch (error) {
        asyncError(res, error);
    }
});

// ========================================
// AUTHENTICATION
// ========================================

// CUSTOMER REGISTRATION
app.post("/api/auth/register", async (req, res) => {
    try {
        const { name, email, password, phone, address } = req.body;

        validateCredentials({ name, email, password });

        if (phone !== undefined && typeof phone !== "string") {
            throw createError("Phone must be a string");
        }

        if (address !== undefined && typeof address !== "string") {
            throw createError("Address must be a string");
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            phone: phone || "",
            address: address || "",
            role: "customer"
        });

        res.status(201).json({
            success: true,
            message: "Registration successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
            throw createError("Email and password are required");
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                message: "Account is inactive"
            });
        }

        if (!process.env.JWT_SECRET) {
            throw createError("JWT_SECRET is not configured", 500);
        }

        const token = jwt.sign(
            {
                id: user._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
        );

        res.json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// CUSTOMER DASHBOARD
app.get("/api/customer/dashboard", protect, authorize("customer"), (req, res) => {
    res.json({
        message: "Welcome Customer",
        user: req.user
    });
});

// ADMIN DASHBOARD
app.get("/api/admin/dashboard", protect, authorize("admin"), (req, res) => {
    res.json({ message: "Welcome Admin" });
});

// SUPPORT DASHBOARD
app.get("/api/support/dashboard", protect, authorize("support"), (req, res) => {
    res.json({ message: "Welcome Support Agent" });
});

// CREATE FIRST ADMIN
let adminSetupInProgress = false;

app.post("/api/auth/create-admin", async (req, res) => {
    try {
        if (!process.env.ADMIN_SETUP_KEY) {
            return res.status(503).json({
                message: "Admin setup is disabled. ADMIN_SETUP_KEY is not configured."
            });
        }

        if (adminSetupInProgress) {
            return res.status(409).json({
                message: "Admin setup is already in progress"
            });
        }

        const setupKey = req.headers["x-admin-setup-key"];

        if (setupKey !== process.env.ADMIN_SETUP_KEY) {
            return res.status(403).json({ message: "Invalid setup key" });
        }

        const existingAdmin = await User.findOne({ role: "admin" });

        if (existingAdmin) {
            return res.status(400).json({
                message: "Admin account already exists"
            });
        }

        const { name, email, password } = req.body;
        validateCredentials({ name, email, password });

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(400).json({
                message: "Email already registered"
            });
        }

        adminSetupInProgress = true;

        const hashedPassword = await bcrypt.hash(password, 10);

        const admin = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: "admin"
        });

        res.status(201).json({
            success: true,
            message: "Admin created successfully",
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role
            }
        });
    } catch (error) {
        asyncError(res, error, 400);
    } finally {
        adminSetupInProgress = false;
    }
});

// CREATE SUPPORT AGENT
app.post("/api/admin/create-support", protect, authorize("admin"), async (req, res) => {
    try {
        const { name, email, password } = req.body;
        validateCredentials({ name, email, password });

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(400).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const support = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: "support"
        });

        res.status(201).json({
            success: true,
            message: "Support Agent created successfully",
            user: {
                id: support._id,
                name: support.name,
                email: support.email,
                role: support.role
            }
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// ========================================
// ORDERS
// ========================================

// PLACE ORDER
app.post("/api/orders", protect, authorize("customer"), async (req, res) => {
    const deductedItems = [];

    try {
        const { items, shippingAddress, paymentMethod } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            throw createError("Cart is empty");
        }

        if (
            !shippingAddress ||
            !isNonEmptyString(shippingAddress.line1) ||
            !isNonEmptyString(shippingAddress.city) ||
            !isNonEmptyString(shippingAddress.state) ||
            !isNonEmptyString(String(shippingAddress.pin || ""))
        ) {
            throw createError("Complete shipping address is required");
        }

        const allowedPayments = ["cod", "upi", "card"];
        const selectedPayment = paymentMethod || "cod";

        if (!allowedPayments.includes(selectedPayment)) {
            throw createError("Invalid payment method");
        }

        // Combine duplicate product IDs into one quantity.
        const quantityMap = new Map();

        for (const item of items) {
            if (!item || !isValidId(item.productId)) {
                throw createError("Invalid product ID");
            }

            const quantity = Number(item.qty);

            if (!Number.isInteger(quantity) || quantity < 1) {
                throw createError("Invalid quantity");
            }

            const id = item.productId.toString();
            quantityMap.set(id, (quantityMap.get(id) || 0) + quantity);
        }

        const orderItems = [];
        let totalAmount = 0;

        // Validate all products before deducting any stock.
        for (const [productId, quantity] of quantityMap.entries()) {
            const product = await Product.findById(productId);

            if (!product) {
                throw createError("Product not found", 404);
            }

            if (product.stock < quantity) {
                throw createError(`Insufficient stock for ${product.name}`);
            }

            orderItems.push({
                product: product._id,
                name: product.name,
                price: product.price,
                quantity,
                image: product.image
            });

            totalAmount += product.price * quantity;
        }

        // Atomically deduct stock. A concurrent order cannot oversell
        // the same product because stock must still be >= requested quantity.
        for (const item of orderItems) {
            const updatedProduct = await Product.findOneAndUpdate(
                {
                    _id: item.product,
                    stock: { $gte: item.quantity }
                },
                {
                    $inc: { stock: -item.quantity }
                },
                { new: true }
            );

            if (!updatedProduct) {
                throw createError(
                    `Insufficient stock for ${item.name}. Please try again.`
                );
            }

            deductedItems.push({
                productId: item.product,
                quantity: item.quantity
            });
        }

        const address =
            `${shippingAddress.line1.trim()}, ` +
            `${shippingAddress.city.trim()}, ` +
            `${shippingAddress.state.trim()} - ` +
            `${String(shippingAddress.pin).trim()}`;

        const order = await Order.create({
            user: req.user._id,
            items: orderItems,
            totalAmount,
            shippingAddress: address,
            paymentMethod: selectedPayment === "cod" ? "COD" : "Dummy"
        });

        // Order created successfully. No rollback is needed.
        deductedItems.length = 0;

        res.status(201).json({
            success: true,
            message: "Order placed successfully",
            order
        });
    } catch (error) {
        // If any deduction or order creation fails, restore prior deductions.
        try {
            await rollbackStock(deductedItems);
        } catch (rollbackError) {
            console.error("Stock rollback failed:", rollbackError);
        }

        asyncError(res, error);
    }
});

// GET CUSTOMER ORDERS
app.get("/api/orders", protect, authorize("customer"), async (req, res) => {
    try {
        const orders = await Order.find({
            user: req.user._id
        }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// GET SINGLE CUSTOMER ORDER
app.get("/api/orders/:id", protect, authorize("customer"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid order ID" });
        }

        const order = await Order.findOne({
            _id: req.params.id,
            user: req.user._id
        }).populate("items.product", "name image price");

        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }

        res.status(200).json({ success: true, order });
    } catch (error) {
        asyncError(res, error);
    }
});

// CANCEL CUSTOMER ORDER
app.put("/api/orders/:id/cancel", protect, authorize("customer"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid order ID" });
        }

        const order = await Order.findOneAndUpdate(
            {
                _id: req.params.id,
                user: req.user._id,
                orderStatus: { $in: ["Placed", "Processing"] }
            },
            {
                $set: { orderStatus: "Cancelled" }
            },
            { new: true }
        );

        if (!order) {
            const existingOrder = await Order.findOne({
                _id: req.params.id,
                user: req.user._id
            });

            if (!existingOrder) {
                return res.status(404).json({ message: "Order not found" });
            }

            return res.status(400).json({
                message: "This order cannot be cancelled"
            });
        }

        await restoreOrderStock(order);

        res.status(200).json({
            success: true,
            message: "Order cancelled successfully",
            order
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// GET ALL ORDERS (ADMIN)
app.get("/api/admin/orders", protect, authorize("admin"), async (req, res) => {
    try {
        const orders = await Order.find()
            .populate("user", "name email")
            .populate("items.product", "name image")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// UPDATE ORDER STATUS (ADMIN)
app.put("/api/admin/orders/:id/status", protect, authorize("admin"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid order ID" });
        }

        const { orderStatus } = req.body;

        const transitions = {
            Placed: ["Processing", "Cancelled"],
            Processing: ["Shipped", "Cancelled"],
            Shipped: ["Delivered"],
            Delivered: [],
            Cancelled: []
        };

        if (!Object.prototype.hasOwnProperty.call(transitions, orderStatus)) {
            return res.status(400).json({ message: "Invalid order status" });
        }

        const currentOrder = await Order.findById(req.params.id);

        if (!currentOrder) {
            return res.status(404).json({ message: "Order not found" });
        }

        if (!transitions[currentOrder.orderStatus].includes(orderStatus)) {
            return res.status(400).json({
                message: `Cannot change order status from ${currentOrder.orderStatus} to ${orderStatus}`
            });
        }

        // Conditional update prevents two simultaneous status changes
        // from restoring stock more than once.
        const updatedOrder = await Order.findOneAndUpdate(
            {
                _id: req.params.id,
                orderStatus: currentOrder.orderStatus
            },
            {
                $set: { orderStatus }
            },
            { new: true }
        );

        if (!updatedOrder) {
            return res.status(409).json({
                message: "Order was updated by another request. Please refresh."
            });
        }

        if (orderStatus === "Cancelled") {
            await restoreOrderStock(updatedOrder);
        }

        res.status(200).json({
            success: true,
            message: "Order status updated successfully",
            order: updatedOrder
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// ========================================
// ADMIN CUSTOMERS
// ========================================

// GET ALL CUSTOMERS
app.get("/api/admin/customers", protect, authorize("admin"), async (req, res) => {
    try {
        const customers = await User.find({ role: "customer" })
            .select("-password")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: customers.length,
            customers
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// ACTIVATE / DEACTIVATE CUSTOMER
app.put("/api/admin/customers/:id/status", protect, authorize("admin"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid customer ID" });
        }

        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                message: "isActive must be true or false"
            });
        }

        const customer = await User.findOne({
            _id: req.params.id,
            role: "customer"
        });

        if (!customer) {
            return res.status(404).json({ message: "Customer not found" });
        }

        customer.isActive = isActive;
        await customer.save();

        res.status(200).json({
            success: true,
            message: isActive
                ? "Customer account activated"
                : "Customer account deactivated",
            customer: {
                id: customer._id,
                name: customer.name,
                email: customer.email,
                isActive: customer.isActive
            }
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// ========================================
// ADMIN DASHBOARD ANALYTICS
// ========================================

app.get("/api/admin/dashboard/stats", protect, authorize("admin"), async (req, res) => {
    try {
        const [
            totalCustomers,
            totalProducts,
            totalOrders,
            revenueData,
            pendingOrders,
            recentOrders
        ] = await Promise.all([
            User.countDocuments({ role: "customer" }),
            Product.countDocuments(),
            Order.countDocuments(),
            Order.aggregate([
                { $match: { orderStatus: { $ne: "Cancelled" } } },
                { $group: { _id: null, total: { $sum: "$totalAmount" } } }
            ]),
            Order.countDocuments({
                orderStatus: { $in: ["Placed", "Processing"] }
            }),
            Order.find()
                .populate("user", "name email")
                .sort({ createdAt: -1 })
                .limit(5)
        ]);

        res.status(200).json({
            success: true,
            stats: {
                totalCustomers,
                totalProducts,
                totalOrders,
                // This is order value, not necessarily money collected.
                totalRevenue: revenueData[0]?.total || 0,
                pendingOrders
            },
            recentOrders
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// ========================================
// SUPPORT TICKETS
// ========================================

// CREATE TICKET (CUSTOMER)
app.post("/api/support/tickets", protect, authorize("customer"), async (req, res) => {
    try {
        const { subject, message, category, priority } = req.body;

        if (!isNonEmptyString(subject) || !isNonEmptyString(message)) {
            throw createError("Subject and message are required");
        }

        const ticket = await Ticket.create({
            user: req.user._id,
            subject: subject.trim(),
            message: message.trim(),
            category,
            priority
        });

        res.status(201).json({
            success: true,
            message: "Support ticket created successfully",
            ticket
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// GET MY TICKETS
app.get("/api/support/tickets/my", protect, authorize("customer"), async (req, res) => {
    try {
        const tickets = await Ticket.find({
            user: req.user._id
        }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: tickets.length,
            tickets
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// GET ALL TICKETS (SUPPORT + ADMIN)
app.get("/api/support/tickets", protect, authorize("support", "admin"), async (req, res) => {
    try {
        const tickets = await Ticket.find()
            .populate("user", "name email")
            .populate("assignedTo", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: tickets.length,
            tickets
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// GET SINGLE TICKET
app.get("/api/support/tickets/:id", protect, async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid ticket ID" });
        }

        const ticket = await Ticket.findById(req.params.id)
            .populate("user", "name email")
            .populate("assignedTo", "name email")
            .populate("replies.sender", "name role");

        if (!ticket) {
            return res.status(404).json({ message: "Ticket not found" });
        }

        const isCustomerOwner =
            req.user.role === "customer" &&
            ticket.user._id.toString() === req.user._id.toString();

        const isStaff = ["admin", "support"].includes(req.user.role);

        if (!isCustomerOwner && !isStaff) {
            return res.status(403).json({
                message: "You are not authorized to view this ticket"
            });
        }

        res.status(200).json({ success: true, ticket });
    } catch (error) {
        asyncError(res, error);
    }
});

// REPLY TO TICKET
app.post("/api/support/tickets/:id/replies", protect, async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid ticket ID" });
        }

        const { message } = req.body;

        if (!isNonEmptyString(message)) {
            throw createError("Reply message is required");
        }

        const ticket = await Ticket.findById(req.params.id);

        if (!ticket) {
            return res.status(404).json({ message: "Ticket not found" });
        }

        const isCustomerOwner =
            req.user.role === "customer" &&
            ticket.user.toString() === req.user._id.toString();

        const isStaff = ["admin", "support"].includes(req.user.role);

        if (!isCustomerOwner && !isStaff) {
            return res.status(403).json({
                message: "You are not authorized to reply"
            });
        }

        if (["Resolved", "Closed"].includes(ticket.status)) {
            return res.status(400).json({
                message: "This ticket is already closed or resolved"
            });
        }

        ticket.replies.push({
            sender: req.user._id,
            message: message.trim()
        });

        if (isStaff && ticket.status === "Open") {
            ticket.status = "In Progress";

            if (!ticket.assignedTo) {
                ticket.assignedTo = req.user._id;
            }
        }

        await ticket.save();

        res.status(200).json({
            success: true,
            message: "Reply added successfully",
            ticket
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// UPDATE TICKET (SUPPORT + ADMIN)
app.put("/api/support/tickets/:id", protect, authorize("support", "admin"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid ticket ID" });
        }

        const { status, priority, assignedTo } = req.body;

        const ticket = await Ticket.findById(req.params.id);

        if (!ticket) {
            return res.status(404).json({ message: "Ticket not found" });
        }

        const allowedStatuses = ["Open", "In Progress", "Resolved", "Closed"];
        const allowedPriorities = ["Low", "Medium", "High"];

        if (status !== undefined) {
            if (!allowedStatuses.includes(status)) {
                throw createError("Invalid ticket status");
            }

            ticket.status = status;
        }

        if (priority !== undefined) {
            if (!allowedPriorities.includes(priority)) {
                throw createError("Invalid ticket priority");
            }

            ticket.priority = priority;
        }

        if (assignedTo !== undefined) {
            if (assignedTo === null) {
                ticket.assignedTo = null;
            } else {
                if (!isValidId(assignedTo)) {
                    throw createError("Invalid support agent ID");
                }

                const agent = await User.findOne({
                    _id: assignedTo,
                    role: "support",
                    isActive: true
                });

                if (!agent) {
                    throw createError("Invalid support agent");
                }

                ticket.assignedTo = agent._id;
            }
        }

        await ticket.save();

        res.status(200).json({
            success: true,
            message: "Ticket updated successfully",
            ticket
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// ========================================
// REFUND & REPLACEMENT
// ========================================

// CREATE REFUND / REPLACEMENT REQUEST
app.post("/api/orders/:id/return-request", protect, authorize("customer"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid order ID" });
        }

        const { type, reason } = req.body;

        if (!["Refund", "Replacement"].includes(type)) {
            throw createError("Invalid request type");
        }

        if (!isNonEmptyString(reason)) {
            throw createError("Reason is required");
        }

        const order = await Order.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }

        if (order.orderStatus !== "Delivered") {
            throw createError("Only delivered orders are eligible");
        }

        const existingRequest = await ReturnRequest.findOne({
            order: order._id,
            status: { $in: ["Pending", "Approved", "Completed"] }
        });

        if (existingRequest) {
            throw createError(
                "An active or completed request already exists for this order"
            );
        }

        const request = await ReturnRequest.create({
            order: order._id,
            user: req.user._id,
            type,
            reason: reason.trim()
        });

        res.status(201).json({
            success: true,
            message: `${type} request submitted successfully`,
            request
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// GET MY RETURN REQUESTS
app.get("/api/returns/my", protect, authorize("customer"), async (req, res) => {
    try {
        const requests = await ReturnRequest.find({
            user: req.user._id
        })
            .populate("order")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: requests.length,
            requests
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// GET ALL RETURN REQUESTS
app.get("/api/admin/returns", protect, authorize("admin", "support"), async (req, res) => {
    try {
        const requests = await ReturnRequest.find()
            .populate("user", "name email")
            .populate("order")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: requests.length,
            requests
        });
    } catch (error) {
        asyncError(res, error);
    }
});

// UPDATE RETURN REQUEST
app.put("/api/admin/returns/:id", protect, authorize("admin", "support"), async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid return request ID" });
        }

        const { status, adminRemarks } = req.body;

        const allowedStatuses = ["Approved", "Rejected", "Completed"];

        if (!allowedStatuses.includes(status)) {
            throw createError("Invalid request status");
        }

        if (adminRemarks !== undefined && typeof adminRemarks !== "string") {
            throw createError("Admin remarks must be a string");
        }

        const request = await ReturnRequest.findById(req.params.id);

        if (!request) {
            return res.status(404).json({
                message: "Return request not found"
            });
        }

        if (["Rejected", "Completed"].includes(request.status)) {
            throw createError("This request is already finalized");
        }

        if (status === "Completed" && request.status !== "Approved") {
            throw createError("Only approved requests can be completed");
        }

        request.status = status;

        if (adminRemarks !== undefined) {
            request.adminRemarks = adminRemarks.trim();
        }

        await request.save();

        res.status(200).json({
            success: true,
            message: "Request updated successfully",
            request
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// ========================================
// PROFILE MANAGEMENT
// ========================================

// GET MY PROFILE
app.get("/api/profile", protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select("-password");

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({ success: true, user });
    } catch (error) {
        asyncError(res, error);
    }
});

// UPDATE MY PROFILE
app.put("/api/profile", protect, async (req, res) => {
    try {
        const { name, phone, address } = req.body;

        if (name !== undefined && !isNonEmptyString(name)) {
            throw createError("Name cannot be empty");
        }

        if (phone !== undefined && typeof phone !== "string") {
            throw createError("Phone must be a string");
        }

        if (address !== undefined && typeof address !== "string") {
            throw createError("Address must be a string");
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        if (name !== undefined) user.name = name.trim();
        if (phone !== undefined) user.phone = phone.trim();
        if (address !== undefined) user.address = address.trim();

        await user.save();

        res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                address: user.address,
                role: user.role
            }
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// CHANGE PASSWORD
app.put("/api/profile/change-password", protect, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!isNonEmptyString(currentPassword) ||
            !isNonEmptyString(newPassword)) {
            throw createError("Both passwords are required");
        }

        if (newPassword.length < 6) {
            throw createError(
                "New password must contain at least 6 characters"
            );
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const isMatch = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Current password is incorrect"
            });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        res.status(200).json({
            success: true,
            message: "Password changed successfully"
        });
    } catch (error) {
        asyncError(res, error, 400);
    }
});

// ========================================
// START SERVER
// ========================================

const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
