# My Product Store (MongoDB, Express, React, Node)

- Website: `/`
- Admin panel: `/admin` (password protected)

Product photos are stored in MongoDB, so they are not lost when the free server restarts.

## Before you start
1. Install **Node.js 22 LTS** (nodejs.org) and **Git** (git-scm.com).
2. Create free accounts on **github.com**, **mongodb.com/atlas** and **render.com**.
3. Unzip this project.

## Step 1: Create the free database (MongoDB Atlas)
1. Log in to Atlas and click **Create** (cluster). Choose **M0 Free**, pick a region near you (for India, Mumbai if offered) and create it.
2. Create a database user. Use a password with **letters and numbers only** (symbols like `@ # /` break the connection link). Save it.
3. Open **Network Access**, **Add IP Address**, **Allow access from anywhere** (`0.0.0.0/0`), confirm. Render needs this.
4. Open your cluster, **Connect**, **Drivers**, and copy the connection string.
5. Replace `<db_password>` with your password, and add `store` before the `?`:
   `mongodb+srv://user:Pass123@cluster0.abcde.mongodb.net/store?retryWrites=true&w=majority`

## Step 2: Run it on your computer (recommended)
1. In the project folder, copy `.env.example` to a new file named `.env` and fill in your values. If a value contains `#`, wrap it in double quotes.
2. Open a terminal in the project folder:

       npm run build
       npm start

3. Open http://localhost:5000 (website) and http://localhost:5000/admin (panel).
4. Add one test product with a photo and check that it appears on the website.

## Step 3: Put the code on GitHub
1. On GitHub click **New repository**, name it `my-store`, choose **Private**, do not add a README, create it.
2. In the project folder:

       git init
       git add .
       git commit -m "My store"
       git branch -M main
       git remote add origin https://github.com/YOUR-USERNAME/my-store.git
       git push -u origin main

If Git asks who you are, run `git config --global user.name "Your Name"` and
`git config --global user.email "you@example.com"`, then repeat from `git commit`.
Never upload the `.env` file. The `.gitignore` file already keeps it out when you use Git.

## Step 4: Deploy free on Render
1. In Render click **New +**, **Web Service**, connect GitHub and select `my-store`.
2. Settings:

   | Setting | Value |
   |---|---|
   | Language | Node |
   | Branch | main |
   | Root Directory | leave empty |
   | Build Command | `npm run build` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |

3. Under **Environment Variables** add:

   | Key | Value |
   |---|---|
   | MONGODB_URI | your connection string from Step 1 |
   | ADMIN_PASSWORD | a strong password |
   | JWT_SECRET | any long random text |
   | STORE_NAME | your shop name |
   | WHATSAPP_NUMBER | e.g. 919876543210 |
   | CURRENCY | INR |

4. Click **Deploy Web Service** and wait for the log to say `Store running`.
5. Your site is at `https://<your-service-name>.onrender.com` and the panel at `.../admin`.

## Using the admin panel
Log in, fill in name, price, category and description, choose up to 5 photos, click **Add product**.
Use **Edit** to change a product, click a photo's × to remove it, then **Save changes**.
Untick **Show on website** to hide a product without deleting it.

## Updating your website later
Products: just use the admin panel. Code or design: edit, then

    git add .
    git commit -m "Update"
    git push

Render redeploys automatically.

## Free plan limits
- Render free services sleep after 15 minutes without visitors. The next visit takes about a minute to load.
- Render gives 750 free instance hours per month and limited bandwidth.
- Atlas M0 has 512 MB of storage. Photos are shrunk before upload, so that is room for roughly a thousand or more.

## Problems
| What you see | Fix |
|---|---|
| `Could not connect to MongoDB` | Check the password in the link and that `0.0.0.0/0` is in Network Access |
| `Missing environment variable` | Add it in `.env` (local) or Render's Environment tab |
| `Cannot find module` on start | Run `npm run build` first |
| Blank page / not found locally | Run `npm run build` again |
| "Please log in again" | Your 7 day session ended. Log in again |

## What is not included
This is a product showcase with WhatsApp ordering. It has no cart, online payment or customer accounts.
