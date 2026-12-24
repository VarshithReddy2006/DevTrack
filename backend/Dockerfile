# Stage 1: Build
# Docker context: repo root (.)
# Dockerfile path: backend/Dockerfile
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files from backend/ subdirectory (context is repo root)
COPY backend/package*.json backend/.npmrc backend/build-ats-core.mjs ./
COPY packages/ats-core/package.json packages/ats-core/tsconfig.json /packages/ats-core/
COPY packages/ats-core/src /packages/ats-core/src
COPY packages/contracts/ /packages/contracts/

# Install all dependencies (including devDependencies for TypeScript build)
RUN npm ci --prefer-offline --no-audit --no-fund

# Copy source code and build scripts from backend/ subdirectory
COPY backend/tsconfig.json ./
COPY backend/fix-esm-imports.mjs ./
COPY backend/src ./src

# Build the TypeScript code (tsc + ESM import fixer)
RUN npm run build

# Stage 2: Production
FROM node:22-alpine AS runner

# Set Node environment to production
ENV NODE_ENV=production

# Install init and local English OCR tools for the resume upload worker.
RUN apk add --no-cache dumb-init poppler-utils tesseract-ocr tesseract-ocr-data-eng

# Create a non-root user to run the app
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs

WORKDIR /app

# Copy package files and install ONLY production dependencies
COPY backend/package*.json backend/.npmrc backend/build-ats-core.mjs ./
COPY packages/ats-core/package.json /packages/ats-core/
COPY --from=builder /app/node_modules/@devtrack/ats-core/dist /packages/ats-core/dist
COPY packages/contracts/package.json packages/contracts/build-for-app.mjs /packages/contracts/
COPY --from=builder /app/node_modules/@devtrack/contracts/dist /packages/contracts/dist
RUN npm ci --omit=dev --prefer-offline --no-audit --no-fund && npm cache clean --force

# Copy compiled output from the builder stage
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist

# Fonts for the render worker (read at runtime from ../../../../assets/fonts relative to dist/modules/profile/og)
COPY --chown=nodejs:nodejs backend/assets ./assets

# Change ownership of the app directory to the non-root user
RUN mkdir -m 700 /app/uploads && chown -R nodejs:nodejs /app

# Switch to the non-root user
USER nodejs

# Expose the application port
EXPOSE 3001

# Use dumb-init as the entrypoint to handle PID 1 responsibilities
ENTRYPOINT ["/usr/bin/dumb-init", "--"]

# Run the application
CMD ["node", "dist/index.js"]
