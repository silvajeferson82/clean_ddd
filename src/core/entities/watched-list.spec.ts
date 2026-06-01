import { test, expect, describe, beforeEach } from 'vitest'
import { WatchedList } from '@/core/entities/watched-list'

class NumberWatchedList extends WatchedList<number> {
  compareItems(a: number, b: number): boolean {
    return a === b
  }
}

describe('Watched List', () => {
  let list: NumberWatchedList

  beforeEach(() => {
    list = new NumberWatchedList([1, 2, 3])
  })

  test('should be able to create a watched list with initial items', () => {
    expect(list.currentItems).toHaveLength(3)
  })

  test('should be able to add new items to the list', () => {
    list.add(4)

    expect(list.currentItems).toHaveLength(4)
    expect(list.getNewItems()).toEqual([4])
  })

  test('should be able to remove items from the list', () => {
    list.remove(2)

    expect(list.currentItems).toHaveLength(2)
    expect(list.getRemovedItems()).toEqual([2])
  })

  test('should be able to add an item even if it was removed before', () => {
    list.remove(2)
    list.add(2)

    expect(list.currentItems).toHaveLength(3)
    expect(list.getRemovedItems()).toEqual([])
    expect(list.getNewItems()).toEqual([])
  })

  test('should be able to remove an item even if it was added before', () => {
    list.add(4)
    list.remove(4)

    expect(list.currentItems).toHaveLength(3)
    expect(list.getRemovedItems()).toEqual([])
    expect(list.getNewItems()).toEqual([])
  })

  test('should be able to update watched list items', () => {
    list.update([1, 3, 5])

    expect(list.getRemovedItems()).toEqual([2])
    expect(list.getNewItems()).toEqual([5])
  })
})
