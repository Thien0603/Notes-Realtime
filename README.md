# Real-Time Collaborative Workspace: TDTU Notes

## Project Overview
This project is a **Real-Time Collaborative Document Editor** developed as a midterm assignment for the **Web Programming & Applications** course at Ton Duc Thang University. The system leverages **Event-Driven Architecture (EDA)** to allow multiple users to edit notes simultaneously with instant synchronization.

## Authors
- **Pham Duc Thien** - Student ID: 521H0158
- **Hoang Le Minh Nhat** - Student ID: 523H0064
- **Supervision Lecturer:** Dr. Le Van Vang
- **Group:** Đề tài 4 - N07-T01

## Technical Stack
- **Backend:** Laravel 11 (PHP)
- **Real-Time Engine:** Node.js & Socket.io
- **Database:** MySQL
- **Frontend:** Bootstrap 5, Summernote Lite (Rich Text Editor), JavaScript

## Core Features
- **Instant Synchronization:** Real-time text updates between clients using WebSockets.
- **Room Management:** Isolated sessions for different documents to ensure data integrity.
- **Presence Awareness:** Real-time notifications of users joining or leaving a session.
- **Enhanced UI:** Fully responsive design with an integrated Dark Mode for the rich-text editor.

---

## Local Installation & Setup Instructions

### 1. Prerequisites
Ensure you have the following software installed on your machine:
- PHP >= 8.2 & Composer
- Node.js & NPM
- MySQL Server (via XAMPP, Laragon, or similar)

### 2. Web Server Setup (Laravel)

**Step 1: Open Terminal**
Navigate to the project root directory in your terminal.

**Step 2: Install PHP dependencies**
Run the following command to install required Laravel packages:
```bash
composer install

Step 3: Configure Environment Variables

Duplicate the .env.example file and rename it to .env.

Open the new .env file and update your database credentials (DB_DATABASE, DB_USERNAME, DB_PASSWORD).

Step 4: Generate Application Key

Bash
php artisan key:generate
Step 5: Run Database Migrations
Create tables and insert initial fake data by running:

Bash
php artisan migrate --seed
Step 6: Create Storage Link

Bash
php artisan storage:link
Step 7: Start the Laravel Server

Bash
php artisan serve
3. Socket Server Setup (Node.js)
Step 1: Navigate to Socket Directory
Open a new terminal window and navigate to the socket server folder:

Bash
cd socket-server
Step 2: Install Node Dependencies

Bash
npm install
Step 3: Start the Socket Server

Bash
node server.js

Testing CredentialsTo verify the collaborative features, please use the following pre-seeded
Email: thien632003@gmail.com
Password: Thien0603*

For the best demonstration, log in using two different browser instances (e.g., Chrome and Edge) to observe the immediate synchronization.

Website_Deloy (Live): http://ghichucuatoi.gt.tc/public/
GitHub: Link Web chính (Laravel): https://github.com/Thien0603/Notes-Realtime
        Link Server Socket (Node.js): https://github.com/Thien0603/Socket-Server
Video_demo: https://drive.google.com/drive/folders/13JT4-NX9Rq_yzH3J2LJXXOsDmh9G6SJq?usp=sharing