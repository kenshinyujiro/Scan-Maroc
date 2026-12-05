# Use a Node.js base image
FROM node:22-slim

# Install Python 3, pip, and clean up apt cache to keep image small
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files and install Node.js dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy Python requirements and install Python dependencies
# (Make sure backend/requirements.txt exists if you have python dependencies)
COPY backend/requirements.txt ./backend/
RUN pip3 install --no-cache-dir -r backend/requirements.txt --break-system-packages

# Copy the rest of the application files
COPY . .

# Set environment variables
ENV PORT=3000

# Expose port 3000
EXPOSE 3000

# Start the application
CMD ["npm", "start"]
