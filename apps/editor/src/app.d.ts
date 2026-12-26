declare global {
  namespace App {
    interface Error {
      // What went wrong in a developer's words, for Copy details.
      details?: string;
    }
  }
}

export {};
