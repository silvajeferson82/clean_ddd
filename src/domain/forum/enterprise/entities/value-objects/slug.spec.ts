import { test, expect } from 'vitest'
import { Slug } from './slug'

test('should create a slug from a text', () => {
  const slug = Slug.createFromText('Hello World')
  expect(slug.value).toEqual('hello-world')
})
