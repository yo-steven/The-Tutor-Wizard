const express = require('express');
const axios = require('axios');
const path = require('path');
const bodyParser = require('body-parser');
const rateLimit = require('express-rate-limit');
const validator = require('validator');
const sanitizeHtml = require('sanitize-html');
const http = require('http');
const socketIo = require('socket.io');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

require('dotenv').config();

app.use(express.static(path.join(__dirname, 'crossFile')));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.json());

// Serve static files from the 'public' directory
app.use('/', express.static(path.join(__dirname, '0 - homePage')));

app.use('/admin', express.static(path.join(__dirname, 'adminPage')));
app.use('/admin/login', express.static(path.join(__dirname, 'loginPage')));

app.use('/student', express.static(path.join(__dirname, 'studentPage')));

app.use('/terms', express.static(path.join(__dirname, 'crossFile', 'terms.html')));
app.use('/privacy', express.static(path.join(__dirname, 'crossFile', 'privacy.html')));

// Additional Pages
app.get('/thankYou', (req, res) => {
  res.sendFile(path.join(__dirname, 'crossFile', 'thankYou.html'));
});

// Rate limiter for questions - 1 request per 10 minutes
const questionRateLimit = rateLimit({
    windowMs: 1, // 10 minutes
    max: 1, // limit each IP to 1 request per windowMs
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: 'Too many questions. Please wait before submitting another question.'
    }
});

// Global state for questions
const appState = {
    acceptingQuestions: true,
    pendingQuestions: [],
    approvedQuestions: []
};

// Middleware to validate question submission
const validateQuestion = (req, res, next) => {
    if (!appState.acceptingQuestions) {
        return res.status(403).json({
            success: false,
            error: 'The professor is not accepting questions at this time.'
        });
    }

    const { name, email, subject, message, contactType } = req.body;

    // Sanitize inputs
    const sanitizedData = {
        name: sanitizeHtml(name?.trim() || '', { allowedTags: [], allowedAttributes: {} }),
        email: sanitizeHtml(email?.trim() || '', { allowedTags: [], allowedAttributes: {} }),
        subject: sanitizeHtml(subject?.trim() || '', { allowedTags: [], allowedAttributes: {} }),
        message: sanitizeHtml(message?.trim() || '', { 
            allowedTags: ['b', 'i', 'em', 'strong'], 
            allowedAttributes: {} 
        }),
        contactType: sanitizeHtml(contactType?.trim() || '', { allowedTags: [], allowedAttributes: {} })
    };

    // Validate fields
    if (!sanitizedData.name || sanitizedData.name.length < 2) {
        return res.status(400).json({
            success: false,
            error: 'Please provide your name'
        });
    }

    if (!validator.isEmail(sanitizedData.email)) {
        return res.status(400).json({
            success: false,
            error: 'Please provide a valid email address'
        });
    }

    if (!sanitizedData.subject || sanitizedData.subject.length < 3) {
        return res.status(400).json({
            success: false,
            error: 'Please provide a subject for your message'
        });
    }

    if (!sanitizedData.contactType || !['questions', 'tutoring'].includes(sanitizedData.contactType)) {
        return res.status(400).json({
            success: false,
            error: 'Please select a valid contact type'
        });
    }

    // Add sanitized data to request object
    req.sanitizedQuestion = sanitizedData;
    next();
};

// Submit question endpoint
app.post('/api/question', questionRateLimit, validateQuestion, async (req, res) => {
    try {
        const question = {
            id: uuidv4(),
            ...req.sanitizedQuestion,
            timestamp: new Date(),
            ipAddress: req.ip,
            status: 'sent'
        };

        // Add to pending questions
        appState.pendingQuestions.push(question);

        // Notify admin of new question via socket
        io.to('admin').emit('admin:newQuestion', question);

        res.status(200).json({ 
            success: true, 
            message: "Your question has been submitted and is awaiting approval." 
        });
    } catch (error) {
        console.error("Error processing question:", error);
        res.status(500).json({ 
            success: false, 
            error: "An error occurred while processing your question. Please try again later." 
        });
    }
});

// Get approved questions endpoint (for students)
app.get('/api/questions', (req, res) => {
    res.status(200).json({ 
        success: true, 
        questions: appState.approvedQuestions 
    });
});

// Admin authentication API
app.post('/api/admin/login', (req, res) => {
    const { password } = req.body;
    
    // Compare with the environment variable
    if (password === process.env.adminpass) {
        // Generate a simple token (in a production app, use JWT or similar)
        const token = Math.random().toString(36).substring(2, 15) + 
                     Math.random().toString(36).substring(2, 15);
        
        res.status(200).json({
            success: true,
            token: token,
            message: 'Authentication successful'
        });
    } else {
        res.status(401).json({
            success: false,
            error: 'Invalid password'
        });
    }
});

// Socket.io logic
io.on('connection', (socket) => {
    console.log('New client connected');

    // Check if it's an admin connection
    socket.on('admin:auth', () => {
        // In a real app, you'd implement proper authentication here
        socket.join('admin');
        console.log('Admin authenticated');
    });

    // Admin requests initial data
    socket.on('admin:requestData', () => {
        if (socket.rooms.has('admin')) {
            socket.emit('admin:initialData', {
                acceptingQuestions: appState.acceptingQuestions,
                pendingQuestions: appState.pendingQuestions,
                approvedQuestions: appState.approvedQuestions
            });
        }
    });

    // Toggle accepting questions
    socket.on('admin:toggleAcceptingQuestions', (value) => {
        if (socket.rooms.has('admin')) {
            appState.acceptingQuestions = value;
            // Broadcast to all clients
            io.emit('status:acceptingQuestions', value);
        }
    });

    // Admin approves a question
    socket.on('admin:approveQuestion', ({ questionId, question }) => {
        if (socket.rooms.has('admin')) {
            // Find the question in pending list
            const index = appState.pendingQuestions.findIndex(q => q.id === questionId);

            if (index !== -1) {
                // Update status
                appState.pendingQuestions[index].status = 'approved';
                const approvedQuestion = { ...appState.pendingQuestions[index] };

                // Move to approved list
                appState.approvedQuestions.push(approvedQuestion);

                // Remove from pending list
                appState.pendingQuestions.splice(index, 1);

                // Notify admin and students
                io.to('admin').emit('admin:questionApproved', { questionId, question: approvedQuestion });
                io.emit('student:newApprovedQuestion', approvedQuestion);
            }
        }
    });

    // Admin deletes a question
    socket.on('admin:deleteQuestion', (questionId) => {
        if (socket.rooms.has('admin')) {
            // Remove from pending list
            appState.pendingQuestions = appState.pendingQuestions.filter(q => q.id !== questionId);

            // Notify admin
            io.to('admin').emit('admin:questionDeleted', questionId);
        }
    });

    // Admin marks a question as complete
    socket.on('admin:completeQuestion', (questionId) => {
        if (socket.rooms.has('admin')) {
            // Remove from approved list
            appState.approvedQuestions = appState.approvedQuestions.filter(q => q.id !== questionId);

            // Notify admin and students
            io.to('admin').emit('admin:questionCompleted', questionId);
            io.emit('student:questionCompleted', questionId);
        }
    });

    // Admin reorders questions
    socket.on('admin:reorderQuestions', (newQuestions) => {
        if (socket.rooms.has('admin')) {
            // Update approved questions order
            appState.approvedQuestions = newQuestions;

            // Notify admin and students
            io.to('admin').emit('admin:questionsReordered', appState.approvedQuestions);
            io.emit('student:questionsReordered', appState.approvedQuestions);
        }
    });

    // Handle disconnection
    socket.on('disconnect', () => {
        console.log('Client disconnected');
    });
});

// Existing email subscription code
const nodemailer = require('nodemailer');
// Nodemailer configuration
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "exceeltrcode@gmail.com",
    pass: process.env.emailPassword,
  },
});

const validateEmail = (req, res, next) => {
    const { subscriberEmail, targetEmail } = req.body;

    // Basic sanitization
    const sanitizedSubscriberEmail = sanitizeHtml(subscriberEmail?.trim() || '', {
        allowedTags: [], // No HTML tags allowed
        allowedAttributes: {} // No attributes allowed
    });

    const sanitizedTargetEmail = sanitizeHtml(targetEmail?.trim() || '', {
        allowedTags: [],
        allowedAttributes: {}
    });

    // Validate emails
    if (!validator.isEmail(sanitizedSubscriberEmail)) {
        return res.status(400).json({
            success: false,
            error: 'Invalid subscriber email format'
        });
    }

    if (!validator.isEmail(sanitizedTargetEmail)) {
        return res.status(400).json({
            success: false,
            error: 'Invalid target email format'
        });
    }

    // sanitized emails to request
    req.sanitizedEmails = {
        subscriberEmail: sanitizedSubscriberEmail,
        targetEmail: sanitizedTargetEmail
    };

    next();
};

// Subscription rate limiter
const subscribeLimit = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour window
    max: 5, // limit each IP to 5 requests per windowMs
    message: {
        success: false,
        error: 'Too many subscription attempts. Please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.post('/api/subscribe', subscribeLimit, validateEmail, async (req, res) => {
  const { subscriberEmail, targetEmail } = req.body;
  const timestamp = new Date().toLocaleString();

  // HTML template for the email
  const htmlTemplate = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            background: linear-gradient(135deg, #4338ca 0%, #6366f1 100%);
            color: white;
            padding: 20px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .content {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 0 0 10px 10px;
            border: 1px solid #e9ecef;
          }
          .footer {
            text-align: center;
            margin-top: 20px;
            font-size: 0.9em;
            color: #6c757d;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>New Newsletter Subscription</h2>
          </div>
          <div class="content">
            <p>A new user has subscribed to the newsletter.</p>
            <p><strong>Subscriber Email:</strong> ${subscriberEmail}</p>
            <p><strong>Time of Subscription:</strong> ${timestamp}</p>
            <p>Please add this subscriber to your mailing list and grant future updates about ShareMe.Chat</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} ShareMe.Chat. All rights reserved.</p>
            <p><small>This is an automated message from your website. Please do not reply to this email.</small></p>
          </div>
        </div>
      </body>
    </html>
  `;

  // Email configuration
  const mailOptions = {
    from: "exceeltrcode@gmail.com",
    to: targetEmail,
    subject: "TutorWizard - New Newsletter Subscription",
    html: htmlTemplate
  };

  try {
    // Send the email
    await transporter.sendMail(mailOptions);

    // Send confirmation email to subscriber
    const subscriberMailOptions = {
      from: "exceeltrcode@gmail.com",
      to: subscriberEmail,
      subject: "Welcome to ShareMe.Chat Newsletter!",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body {
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .header {
                background: linear-gradient(135deg, #4338ca 0%, #6366f1 100%);
                color: white;
                padding: 20px;
                text-align: center;
                border-radius: 10px 10px 0 0;
              }
              .content {
                background: #f8f9fa;
                padding: 20px;
                border-radius: 0 0 10px 10px;
                border: 1px solid #e9ecef;
              }
              .content a {
                color: #fff;
              }
              .footer {
                text-align: center;
                margin-top: 20px;
                font-size: 0.9em;
                color: #6c757d;
              }
              .button {
                background: #4338ca;
                color: white;
                padding: 12px 25px;
                text-decoration: none;
                border-radius: 5px;
                display: inline-block;
                margin: 20px 0;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h2>Welcome to ShareMe.Chat!</h2>
              </div>
              <div class="content">
                <p>Thank you for subscribing to our newsletter!</p>
                <p>You'll be among the first to receive:</p>
                <ul>
                  <li>Product updates and new features</li>
                  <li>Industry insights and best practices</li>
                  <li>Tips for improving customer engagement</li>
                  <li>Exclusive offers and promotions</li>
                </ul>
                <center>
                  <a href="https://shareme.chat" target="_blank" class="button">Visit Our Website</a>
                </center>
                <p>If you have any questions, feel free to reach out to our support team.</p>
              </div>
              <div class="footer">
                <p>© ${new Date().getFullYear()} ShareMe.Chat. All rights reserved.</p>
                <p><small>You received this email because you subscribed to our newsletter.</small></p>
              </div>
            </div>
          </body>
        </html>
      `
    };

    await transporter.sendMail(subscriberMailOptions);

    res.status(200).json({ 
      success: true, 
      message: "Subscription processed successfully" 
    });

  } catch (error) {
    console.error("Error sending email:", error);
    res.status(500).json({ 
      success: false, 
      error: "Error processing subscription" 
    });
  }
});

// Start the server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});