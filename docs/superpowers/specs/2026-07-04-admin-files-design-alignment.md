# Design Specification: Admin Files Design Alignment

This document outlines the changes to align the `/admin/files` page and its associated components with the unified premium design system used in other admin pages (such as `/admin/lessons` and `/admin/students`).

## Proposed Changes

### 1. File Manager Page Layout (`src/app/admin/files/page.tsx`)

* **Stats Cards**:
  * Total Files Stat Count: Change text color from `text-blue-600` to `#1B9AAA`.
  * Orphan Files Stat Count: Change text color from `text-yellow-600` to `#D97706`.
  * Active Files Stat Count: Change text color from `text-green-600` to `#06D6A0`.
* **Primary Actions**:
  * Scan Orphan Files Button: Replace `bg-blue-600 hover:bg-blue-700` with the brand gradient `bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`.
  * Delete Selected Button: Replace `bg-[#EF476F] hover:bg-red-700` with `bg-gradient-to-r from-[#EF476F] to-red-600 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`.
* **View Toggle**:
  * Grid/List view mode toggle active state color changes from `text-blue-600` to `text-[#1B9AAA]`.
* **Filter Inputs**:
  * Select elements focus outline ring changes from `focus:ring-blue-500` to `focus:ring-[#1B9AAA]`.
* **Table Rows (List View)**:
  * Checkboxes: Change color from `text-blue-600 focus:ring-blue-500` to `text-[#1B9AAA] focus:ring-[#1B9AAA]`.
  * Selected row background highlight: Change from `bg-blue-50/40` to `bg-[#1B9AAA]/5`.
  * Badges:
    * Type badge: Change from `bg-blue-100 text-blue-800` to `bg-[#1B9AAA]/10 text-[#1B9AAA]`.
    * Orphan status badge: Change from `bg-yellow-100 text-yellow-800` to `bg-[#FFC43D]/10 text-[#B45309]`.
  * Action Row buttons:
    * History button: `text-blue-600 hover:bg-blue-50` ➔ `text-[#1B9AAA] hover:bg-[#1B9AAA]/10`.
    * View button: `text-green-600 hover:bg-green-50` ➔ `text-[#06D6A0] hover:bg-[#06D6A0]/10`.
* **Cards (Grid View)**:
  * Selected Card outline: Change `border-blue-500 bg-blue-50/30` to `border-[#1B9AAA] bg-[#1B9AAA]/5 ring-2 ring-[#1B9AAA]/10`.
  * Unselected Card Hover: Change `border-gray-200 bg-white` to `border-gray-150 hover:border-gray-300 shadow-sm hover:shadow-md transition-all`.
  * Badges inside card match table badge styles.
* **Loading indicator**:
  * Change color of spinner from `text-blue-600` to `text-[#1B9AAA]`.

### 2. Modals

#### Versions Modal (`src/components/admin/files/VersionsModal.tsx`)
* **Restore Button**: Replace `bg-blue-600 hover:bg-blue-700` with brand gradient `bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`.

#### Confirm Bulk Delete Modal (`src/components/admin/ConfirmBulkDeleteModal.tsx`)
* **Type Breakdown Badges**: Change from `bg-blue-100 text-blue-700` to `bg-[#1B9AAA]/10 text-[#1B9AAA]`.
* **Reason Textarea Focus**: Change from `focus:border-blue-500 focus:ring-blue-200` to `focus:border-[#1B9AAA] focus:ring-[#1B9AAA]/20`.
* **Acknowledge Checkbox**: Change from `text-red-600 focus:ring-red-500` to `text-[#EF476F] focus:ring-[#EF476F]`.
* **Delete Action Button**: Replace `bg-red-600 hover:bg-red-700` with the rose gradient `bg-gradient-to-r from-[#EF476F] to-red-600 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`.
