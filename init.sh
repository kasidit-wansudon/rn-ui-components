#!/bin/bash
# init.sh — Scaffold React Native UI component library
set -e
echo "Scaffolding rn-ui-components..."
mkdir -p src/components/Button
mkdir -p src/components/Input
mkdir -p src/components/Card
mkdir -p src/components/Modal
mkdir -p src/components/Toast
mkdir -p src/tokens
mkdir -p src/hooks
mkdir -p src/types
mkdir -p stories
mkdir -p __tests__

cat > package.json << 'EOF'
{
  "name": "rn-ui-components",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "storybook": "storybook start",
    "test": "jest",
    "lint": "eslint . --ext .ts,.tsx",
    "build": "tsc"
  },
  "dependencies": {
    "react": "18.2.0",
    "react-native": "0.74.0",
    "nativewind": "^4.0.0",
    "react-native-reanimated": "^3.6.0"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "@types/react": "^18.2.0"
  }
}
EOF

cat > .gitignore << 'EOF'
node_modules/
.env
*.log
dist/
EOF

echo "✅ rn-ui-components scaffold complete!"
