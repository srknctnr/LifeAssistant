import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createBudgetCategory,
  createExpenseItem,
  createIncome,
  createTransaction,
  endBudgetLine,
  listBudgetCategories,
  deleteExpenseItem,
  deleteIncome,
  deleteTransaction,
  listExpenseItems,
  listIncomes,
  listTransactions,
  updateExpenseItem,
  updateIncome,
  updateTransaction,
} from '@/features/budget/api'

const incomesKey = ['incomes'] as const
const expenseItemsKey = ['expense_items'] as const
const transactionsKey = ['transactions'] as const
const budgetCategoriesKey = ['budget_categories'] as const

export function useIncomes() {
  return useQuery({ queryKey: incomesKey, queryFn: listIncomes })
}

// my income is also a line in the group's budget, like the other two below
function useIncomeInvalidation() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: incomesKey })
    queryClient.invalidateQueries({ queryKey: ['member-incomes'] })
    queryClient.invalidateQueries({ queryKey: ['member-budget-summary'] })
  }
}

export function useCreateIncome() {
  const invalidate = useIncomeInvalidation()
  return useMutation({ mutationFn: createIncome, onSuccess: invalidate })
}

export function useUpdateIncome() {
  const invalidate = useIncomeInvalidation()
  return useMutation({ mutationFn: updateIncome, onSuccess: invalidate })
}

export function useDeleteIncome() {
  const invalidate = useIncomeInvalidation()
  return useMutation({ mutationFn: deleteIncome, onSuccess: invalidate })
}

export function useExpenseItems() {
  return useQuery({ queryKey: expenseItemsKey, queryFn: listExpenseItems })
}

// A planned expense also moves the family budget totals, the same way a
// transaction does. Without this the family view keeps showing a figure the
// budget page has already corrected.
function useExpenseItemInvalidation() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: expenseItemsKey })
    queryClient.invalidateQueries({ queryKey: ['member-expenses'] })
    queryClient.invalidateQueries({ queryKey: ['member-budget-summary'] })
  }
}

export function useCreateExpenseItem() {
  const invalidate = useExpenseItemInvalidation()
  return useMutation({ mutationFn: createExpenseItem, onSuccess: invalidate })
}

export function useUpdateExpenseItem() {
  const invalidate = useExpenseItemInvalidation()
  return useMutation({ mutationFn: updateExpenseItem, onSuccess: invalidate })
}

export function useEndBudgetLine() {
  const invalidateIncomes = useIncomeInvalidation()
  const invalidateExpenses = useExpenseItemInvalidation()
  return useMutation({
    mutationFn: endBudgetLine,
    onSuccess: () => {
      invalidateIncomes()
      invalidateExpenses()
    },
  })
}

export function useBudgetCategories() {
  return useQuery({
    queryKey: budgetCategoriesKey,
    queryFn: listBudgetCategories,
  })
}

export function useCreateBudgetCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createBudgetCategory,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: budgetCategoriesKey }),
  })
}

export function useTransactions() {
  return useQuery({ queryKey: transactionsKey, queryFn: listTransactions })
}

// A spend of mine is also a row in the group space: the family surfaces read
// their own per-member keys (space-data.ts), which nothing else invalidates.
// Now that a spend can be logged from any route — including while standing on
// the group page — those have to be refreshed too, or the group card keeps
// showing a total that the personal card has already moved past.
function useTransactionInvalidation() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: transactionsKey })
    queryClient.invalidateQueries({ queryKey: ['member-transactions'] })
    queryClient.invalidateQueries({ queryKey: ['member-budget-summary'] })
  }
}

export function useCreateTransaction() {
  const invalidate = useTransactionInvalidation()
  return useMutation({ mutationFn: createTransaction, onSuccess: invalidate })
}

export function useUpdateTransaction() {
  const invalidate = useTransactionInvalidation()
  return useMutation({ mutationFn: updateTransaction, onSuccess: invalidate })
}

export function useDeleteTransaction() {
  const invalidate = useTransactionInvalidation()
  return useMutation({
    mutationFn: deleteTransaction,
    onSuccess: invalidate,
  })
}

export function useDeleteExpenseItem() {
  const invalidate = useExpenseItemInvalidation()
  return useMutation({ mutationFn: deleteExpenseItem, onSuccess: invalidate })
}
