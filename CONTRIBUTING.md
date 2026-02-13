# Contributing to DDOG Stock Viewer

Thank you for your interest in contributing! 🎉

## How to Contribute

### Reporting Issues
- Check if the issue already exists
- Provide clear description and steps to reproduce
- Include screenshots if applicable

### Submitting Pull Requests

1. **Fork the repository**
   ```bash
   # Fork on GitHub, then clone your fork
   git clone https://github.com/YOUR_USERNAME/ddog-stocks.git
   cd ddog-stocks
   ```

2. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Make your changes**
   - Write clear, concise commit messages
   - Follow existing code style
   - Test your changes locally

4. **Test locally**
   ```bash
   yarn install
   yarn start
   # Open http://localhost:3000 and verify changes
   ```

5. **Commit and push**
   ```bash
   git add .
   git commit -m "Add: description of your changes"
   git push origin feature/your-feature-name
   ```

6. **Create Pull Request**
   - Go to your fork on GitHub
   - Click "New Pull Request"
   - Provide clear description of changes
   - Reference any related issues

## Development Setup

```bash
# Install dependencies
yarn install

# Fetch initial data (first time only)
yarn fetch-data

# Start development server
yarn start
```

## Code Style

- Use 4 spaces for indentation
- Use descriptive variable names
- Add comments for complex logic
- Keep functions focused and small

## Pull Request Guidelines

- **One feature per PR** - Keep changes focused
- **Clear description** - Explain what and why
- **Test locally** - Ensure app works before submitting
- **Update README** - If adding new features
- **No breaking changes** - Unless discussed first

## Types of Contributions We Welcome

- 🐛 Bug fixes
- ✨ New features (charts, indicators, UI improvements)
- 📝 Documentation improvements
- 🎨 UI/UX enhancements
- ⚡ Performance optimizations
- 🌐 Internationalization
- ♿ Accessibility improvements

## Questions?

Feel free to open an issue for:
- Feature requests
- Questions about the codebase
- Suggestions for improvements

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
