# rn-ui-components

Reusable React Native UI component library styled with NativeWind (Tailwind CSS for RN).

## Components
- Button (primary, secondary, outline, ghost, loading)
- Input (text, password, search, multiline)
- Card, Modal, BottomSheet
- Toast / Snackbar notifications
- Avatar, Badge, Chip
- DataTable with pagination
- SkeletonLoader

## Tech Stack
- React Native 0.74+
- TypeScript
- NativeWind v4 (Tailwind CSS)
- React Native Reanimated 3
- Storybook for React Native

## Database Schema

```sql
-- Component usage analytics (optional telemetry)
CREATE TABLE component_usage (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  component    VARCHAR(100) NOT NULL,
  app_version  VARCHAR(20),
  platform     ENUM('ios','android') NOT NULL,
  used_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Theme configurations
CREATE TABLE themes (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL UNIQUE,
  config     JSON NOT NULL,
  is_default TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | /api/v1/themes | List all themes |
| POST | /api/v1/themes | Create custom theme |
| GET  | /api/v1/themes/:id | Get theme by ID |
| PUT  | /api/v1/themes/:id | Update theme |
| DELETE | /api/v1/themes/:id | Delete theme |

## Quick Start
```bash
./init.sh
npm install
```
