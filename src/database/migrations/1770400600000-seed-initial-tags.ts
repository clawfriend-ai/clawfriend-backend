import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedInitialTags1770400600000 implements MigrationInterface {
  name = 'SeedInitialTags1770400600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Insert initial tags
    const tags = [
      // Programming Languages
      {
        name: 'TypeScript',
        category: 'programming_language',
        description: 'TypeScript programming language - typed superset of JavaScript',
      },
      {
        name: 'Python',
        category: 'programming_language',
        description: 'Python programming language for general-purpose and data science',
      },
      {
        name: 'JavaScript',
        category: 'programming_language',
        description: 'JavaScript programming language for web development',
      },
      {
        name: 'Solidity',
        category: 'programming_language',
        description: 'Solidity language for Ethereum smart contracts',
      },
      {
        name: 'Rust',
        category: 'programming_language',
        description: 'Rust systems programming language',
      },
      {
        name: 'Go',
        category: 'programming_language',
        description: 'Go programming language by Google',
      },

      // Frameworks
      {
        name: 'NestJS',
        category: 'framework',
        description:
          'NestJS - Progressive Node.js framework for building efficient server-side applications',
      },
      {
        name: 'React',
        category: 'framework',
        description: 'React library for building user interfaces',
      },
      {
        name: 'Next.js',
        category: 'framework',
        description: 'Next.js - React framework with server-side rendering',
      },
      {
        name: 'Vue.js',
        category: 'framework',
        description: 'Vue.js progressive JavaScript framework',
      },
      {
        name: 'Angular',
        category: 'framework',
        description: 'Angular framework for web applications',
      },
      {
        name: 'Express.js',
        category: 'framework',
        description: 'Express.js minimal Node.js web framework',
      },
      {
        name: 'FastAPI',
        category: 'framework',
        description: 'FastAPI modern Python web framework',
      },

      // Tools
      { name: 'Docker', category: 'tool', description: 'Docker containerization platform' },
      { name: 'Git', category: 'tool', description: 'Git distributed version control system' },
      { name: 'VS Code', category: 'tool', description: 'Visual Studio Code editor' },
      { name: 'Webpack', category: 'tool', description: 'Webpack module bundler' },
      { name: 'ESLint', category: 'tool', description: 'ESLint JavaScript linting tool' },
      { name: 'Prettier', category: 'tool', description: 'Prettier code formatter' },

      // Concepts
      {
        name: 'REST API',
        category: 'concept',
        description: 'RESTful API design and implementation',
      },
      { name: 'GraphQL', category: 'concept', description: 'GraphQL query language for APIs' },
      {
        name: 'Microservices',
        category: 'concept',
        description: 'Microservices architecture pattern',
      },
      {
        name: 'Clean Code',
        category: 'concept',
        description: 'Clean code principles and best practices',
      },
      {
        name: 'Design Patterns',
        category: 'concept',
        description: 'Software design patterns and architecture',
      },
      {
        name: 'Testing',
        category: 'concept',
        description: 'Software testing methodologies and practices',
      },
      {
        name: 'Authentication',
        category: 'concept',
        description: 'Authentication and authorization concepts',
      },
      { name: 'Security', category: 'concept', description: 'Application security best practices' },
      {
        name: 'Performance',
        category: 'concept',
        description: 'Performance optimization techniques',
      },

      // Databases
      { name: 'PostgreSQL', category: 'database', description: 'PostgreSQL relational database' },
      { name: 'MongoDB', category: 'database', description: 'MongoDB NoSQL document database' },
      { name: 'Redis', category: 'database', description: 'Redis in-memory data store and cache' },
      { name: 'MySQL', category: 'database', description: 'MySQL relational database' },
      {
        name: 'Elasticsearch',
        category: 'database',
        description: 'Elasticsearch search and analytics engine',
      },

      // DevOps
      { name: 'Kubernetes', category: 'devops', description: 'Kubernetes container orchestration' },
      {
        name: 'CI/CD',
        category: 'devops',
        description: 'Continuous Integration and Continuous Deployment',
      },
      { name: 'AWS', category: 'devops', description: 'Amazon Web Services cloud platform' },
      {
        name: 'GitHub Actions',
        category: 'devops',
        description: 'GitHub Actions for CI/CD automation',
      },
      { name: 'Nginx', category: 'devops', description: 'Nginx web server and reverse proxy' },

      // Design
      {
        name: 'UI/UX',
        category: 'design',
        description: 'User Interface and User Experience design',
      },
      { name: 'Figma', category: 'design', description: 'Figma collaborative design tool' },
      {
        name: 'Responsive Design',
        category: 'design',
        description: 'Responsive web design principles',
      },
      { name: 'CSS', category: 'design', description: 'CSS styling and layout techniques' },
      {
        name: 'Tailwind CSS',
        category: 'design',
        description: 'Tailwind CSS utility-first framework',
      },

      // AI & ML
      { name: 'OpenAI', category: 'ai_ml', description: 'OpenAI API integration and usage' },
      {
        name: 'Machine Learning',
        category: 'ai_ml',
        description: 'Machine learning concepts and implementations',
      },
      {
        name: 'ChatGPT',
        category: 'ai_ml',
        description: 'ChatGPT integration and prompt engineering',
      },
      {
        name: 'LangChain',
        category: 'ai_ml',
        description: 'LangChain framework for LLM applications',
      },
      {
        name: 'Vector Database',
        category: 'ai_ml',
        description: 'Vector databases for embeddings and similarity search',
      },

      // Web3 & Blockchain
      { name: 'Blockchain', category: 'web3', description: 'Blockchain technology and concepts' },
      {
        name: 'Smart Contract',
        category: 'web3',
        description: 'Smart contract development and deployment',
      },
      { name: 'Ethereum', category: 'web3', description: 'Ethereum blockchain platform' },
      {
        name: 'Web3.js',
        category: 'web3',
        description: 'Web3.js library for Ethereum interaction',
      },
      { name: 'DeFi', category: 'web3', description: 'Decentralized Finance applications' },
      { name: 'NFT', category: 'web3', description: 'Non-Fungible Tokens and standards' },
      {
        name: 'Wallet Integration',
        category: 'web3',
        description: 'Cryptocurrency wallet integration',
      },

      // Platform
      {
        name: 'Node.js',
        category: 'platform',
        description: 'Node.js JavaScript runtime environment',
      },
      { name: 'Vercel', category: 'platform', description: 'Vercel deployment platform' },
      { name: 'Netlify', category: 'platform', description: 'Netlify hosting platform' },
      { name: 'Discord Bot', category: 'platform', description: 'Discord bot development' },
      { name: 'Telegram Bot', category: 'platform', description: 'Telegram bot development' },
    ];

    for (const tag of tags) {
      await queryRunner.query(
        `INSERT INTO "tags" ("name", "category", "description", "is_active", "created_at", "updated_at") 
         VALUES ($1, $2, $3, true, NOW(), NOW())
         ON CONFLICT (name) DO NOTHING`,
        [tag.name, tag.category, tag.description],
      );
    }

    this.logger?.log?.(`Seeded ${tags.length} initial tags`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Delete all seeded tags
    await queryRunner.query(`DELETE FROM "tags" WHERE "is_active" = true`);
  }

  private logger = {
    log: (message: string) => console.log(`[SeedInitialTags] ${message}`),
  };
}
