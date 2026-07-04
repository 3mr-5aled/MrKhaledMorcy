# Implementation Plan: Admin Files Design Alignment

This plan outlines the steps to align the admin files manager styling with the unified dashboard design system.

## Phase 1: Update `src/app/admin/files/page.tsx`
* **Step 1.1**: Update Stats Cards text colors (`text-blue-600` ➔ `text-[#1B9AAA]`, `text-yellow-600` ➔ `text-[#D97706]`, `text-green-600` ➔ `text-[#06D6A0]`).
* **Step 1.2**: Update Scan Orphan Files button to gradient class (`bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`).
* **Step 1.3**: Update Delete Selected button to gradient class (`bg-gradient-to-r from-[#EF476F] to-red-600 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`).
* **Step 1.4**: Update active layout toggle buttons state color from `text-blue-600` to `text-[#1B9AAA]`.
* **Step 1.5**: Update focus ring states in filter selects and inputs to `focus:ring-[#1B9AAA]`.
* **Step 1.6**: Update list view table checkboxes to `text-[#1B9AAA] focus:ring-[#1B9AAA]`.
* **Step 1.7**: Update list view table row background selected highlight from `bg-blue-50/40` to `bg-[#1B9AAA]/5`.
* **Step 1.8**: Update list/grid view badges:
  * Type: `bg-blue-100 text-blue-800` ➔ `bg-[#1B9AAA]/10 text-[#1B9AAA]`
  * Status (Orphaned): `bg-yellow-100 text-yellow-800` ➔ `bg-[#FFC43D]/10 text-[#B45309]`
* **Step 1.9**: Update table row action buttons:
  * History: `text-blue-600 hover:bg-blue-50` ➔ `text-[#1B9AAA] hover:bg-[#1B9AAA]/10`
  * Link: `text-green-600 hover:bg-green-50` ➔ `text-[#06D6A0] hover:bg-[#06D6A0]/10`
* **Step 1.10**: Update grid view cards:
  * Selected card class: `border-blue-500 bg-blue-50/30` ➔ `border-[#1B9AAA] bg-[#1B9AAA]/5 ring-2 ring-[#1B9AAA]/10`
  * Unselected card: `border-gray-200 bg-white` ➔ `border-gray-150 hover:border-gray-300 shadow-sm hover:shadow-md transition-all`
* **Step 1.11**: Update loading spinner color to `text-[#1B9AAA]`.

## Phase 2: Update Modals
* **Step 2.1**: Update `src/components/admin/files/VersionsModal.tsx`:
  * Restore button: `bg-blue-600 hover:bg-blue-700` ➔ `bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`.
* **Step 2.2**: Update `src/components/admin/ConfirmBulkDeleteModal.tsx`:
  * Type breakdown badges: `bg-blue-100 text-blue-700` ➔ `bg-[#1B9AAA]/10 text-[#1B9AAA]`.
  * Textarea focus state: `focus:border-blue-500 focus:ring-blue-200` ➔ `focus:border-[#1B9AAA] focus:ring-[#1B9AAA]/20`.
  * Checkbox: `text-red-600 focus:ring-red-500` ➔ `text-[#EF476F] focus:ring-[#EF476F]`.
  * Action button: `bg-red-600 hover:bg-red-700` ➔ `bg-gradient-to-r from-[#EF476F] to-red-600 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`.

## Phase 3: Validation and Build
* **Step 3.1**: Run `npm run build` to verify compilation.
