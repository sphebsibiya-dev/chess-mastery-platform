import { describe, expect, it } from 'vitest'
import { activeTab, countButtonLabel, tabForKey } from './reviewTabs'

describe('activeTab', () => {
  it('shows Analysis until the review is done', () => {
    expect(activeTab('running', null)).toBe('analysis')
    expect(activeTab('loading', null)).toBe('analysis')
    expect(activeTab('error', 'report')).toBe('analysis')
  })

  it('defaults to Report once done and keeps the user choice', () => {
    expect(activeTab('done', null)).toBe('report')
    expect(activeTab('done', 'analysis')).toBe('analysis')
    expect(activeTab('done', 'report')).toBe('report')
    expect(activeTab('done', 'insights')).toBe('insights')
  })
})

describe('tabForKey', () => {
  it('cycles Report → Analysis → Insights and wraps around', () => {
    expect(tabForKey('report', 'ArrowRight', true)).toBe('analysis')
    expect(tabForKey('analysis', 'ArrowRight', true)).toBe('insights')
    expect(tabForKey('insights', 'ArrowRight', true)).toBe('report')
    expect(tabForKey('report', 'ArrowLeft', true)).toBe('insights')
    expect(tabForKey('analysis', 'ArrowLeft', true)).toBe('report')
  })

  it('supports Home and End', () => {
    expect(tabForKey('insights', 'Home', true)).toBe('report')
    expect(tabForKey('report', 'End', true)).toBe('insights')
  })

  it('keeps focus on Analysis while the other tabs are disabled', () => {
    expect(tabForKey('analysis', 'ArrowLeft', false)).toBe('analysis')
    expect(tabForKey('analysis', 'ArrowRight', false)).toBe('analysis')
    expect(tabForKey('analysis', 'Home', false)).toBe('analysis')
  })
})

describe('countButtonLabel', () => {
  it('names the side, count and class', () => {
    expect(countButtonLabel('w', 'mistake', 2)).toBe('White: 2 mistakes, go to the first')
    expect(countButtonLabel('b', 'mistake', 1)).toBe('Black: 1 mistake, go to the first')
    expect(countButtonLabel('w', 'best', 1)).toBe('White: 1 best move, go to the first')
    expect(countButtonLabel('b', 'inaccuracy', 3)).toBe('Black: 3 inaccuracies, go to the first')
    expect(countButtonLabel('w', 'brilliant', 2)).toBe('White: 2 brilliant moves, go to the first')
  })
})
