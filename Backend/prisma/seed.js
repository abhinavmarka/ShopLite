const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { slugify } = require('../src/utils/slug');

const prisma = new PrismaClient();

const CATEGORIES = [
  { name: 'Fiction', description: 'Contemporary and literary fiction titles.' },
  { name: 'Sci-Fi', description: 'Speculative futures, space exploration, and classic sci-fi.' },
  { name: 'Non-Fiction', description: 'Science, personal growth, essays, and history.' },
  { name: 'Design', description: 'Product design, typography, and creative craft.' },
];

const BOOKS = [
  {
    title: 'The Midnight Library',
    author: 'Matt Haig',
    categoryName: 'Fiction',
    price: 16.99,
    stock: 14,
    coverColor: '#2d3a4a',
    isbn: '9780525559474',
    description: 'Between life and death there is a library filled with the lives you could have lived.',
  },
  {
    title: 'Project Hail Mary',
    author: 'Andy Weir',
    categoryName: 'Sci-Fi',
    price: 18.5,
    stock: 10,
    coverColor: '#1f4e5f',
    isbn: '9780593135204',
    description: 'A lone astronaut wakes up millions of miles from home with one mission to save Earth.',
  },
  {
    title: 'Atomic Habits',
    author: 'James Clear',
    categoryName: 'Non-Fiction',
    price: 15.0,
    stock: 22,
    coverColor: '#7c4d2b',
    isbn: '9780735211292',
    description: 'An easy and proven way to build good habits and break bad ones.',
  },
  {
    title: 'The Design of Everyday Things',
    author: 'Don Norman',
    categoryName: 'Design',
    price: 21.0,
    stock: 8,
    coverColor: '#3b4d3b',
    isbn: '9780465050659',
    description: 'Essential principles of human-centered design for products both physical and digital.',
  },
  {
    title: 'Dune',
    author: 'Frank Herbert',
    categoryName: 'Sci-Fi',
    price: 19.99,
    stock: 12,
    coverColor: '#8c5327',
    isbn: '9780441172719',
    description: 'A sweeping epic of politics, ecology, and survival on the desert planet Arrakis.',
  },
  {
    title: 'Klara and the Sun',
    author: 'Kazuo Ishiguro',
    categoryName: 'Fiction',
    price: 17.25,
    stock: 9,
    coverColor: '#5c3d46',
    isbn: '9780593318171',
    description: 'An unforgettable story about loyalty, love, and what it means to be human.',
  },
];

async function main() {
  const categoryMap = new Map();

  for (const cat of CATEGORIES) {
    const slug = slugify(cat.name);
    const saved = await prisma.category.upsert({
      where: { slug },
      update: { name: cat.name, description: cat.description },
      create: { name: cat.name, slug, description: cat.description },
    });
    categoryMap.set(cat.name, saved);
  }

  for (const book of BOOKS) {
    const category = categoryMap.get(book.categoryName);
    const slug = slugify(`${book.title}-${book.author}`);
    await prisma.product.upsert({
      where: { slug },
      update: {
        title: book.title,
        author: book.author,
        description: book.description,
        price: book.price,
        stock: book.stock,
        coverColor: book.coverColor,
        isbn: book.isbn,
        categoryId: category.id,
      },
      create: {
        title: book.title,
        slug,
        author: book.author,
        description: book.description,
        price: book.price,
        stock: book.stock,
        coverColor: book.coverColor,
        isbn: book.isbn,
        categoryId: category.id,
      },
    });
  }

  const adminPasswordHash = await bcrypt.hash('Admin123!', 12);
  await prisma.user.upsert({
    where: { email: 'admin@shoplite.com' },
    update: {},
    create: {
      name: 'ShopLite Admin',
      email: 'admin@shoplite.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  const customerPasswordHash = await bcrypt.hash('Reader123!', 12);
  await prisma.user.upsert({
    where: { email: 'reader@shoplite.com' },
    update: {},
    create: {
      name: 'Alex Reader',
      email: 'reader@shoplite.com',
      passwordHash: customerPasswordHash,
      role: 'CUSTOMER',
    },
  });

  console.log('Seeded ShopLite categories, books, and sample users.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
