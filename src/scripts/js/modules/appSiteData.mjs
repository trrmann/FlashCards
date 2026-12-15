/** The site's title and owner name and the signed-in user shown in page headings. */
export class appSiteData {
  title;
  name;
  userId;
  userFullName;
  isLoggedIn;

  constructor() {
    this.init('Home', '');
    this.userId = null;
    this.userFullName = '';
    this.isLoggedIn = false;
  }

  /** Set the title and the owner name. */
  init(title, name) {
    this.setTitle(title);
    this.setName(name);
  }

  /** The site title. */
  getTitle() {
    return this.title;
  }

  /** Set the site title. */
  setTitle(title) {
    this.title = title;
  }

  /** The owner name. */
  getName() {
    return this.name;
  }

  /** Set the owner name. */
  setName(name) {
    this.name = name;
  }

  /** The words between the title and 'Flash Card Service': 'the ' with no owner name, otherwise a possessive ('s personal '). */
  getNameHeadingHelp() {
    if (this.getName() === '') {
      return 'the ';
    } else {
      return "'s personal ";
    }
  }

  /** The page title, for example "Home - Pat's personal Flash Card Service.". */
  getSiteTitle() {
    return `${this.getTitle()} - ${this.getName()}${this.getNameHeadingHelp()}Flash Card Service.`;
  }

  // User session management
  /** Record the signed-in user. */
  setUser(userId, fullName) {
    this.userId = userId;
    this.userFullName = fullName;
    this.isLoggedIn = true;
  }

  /** Forget the signed-in user. */
  clearUser() {
    this.userId = null;
    this.userFullName = '';
    this.isLoggedIn = false;
  }

  /** Whether a user is signed in. */
  getIsLoggedIn() {
    return this.isLoggedIn;
  }

  /** The signed-in user's id, or null. */
  getUserId() {
    return this.userId;
  }

  /** The signed-in user's full name, or an empty string. */
  getUserFullName() {
    return this.userFullName;
  }
}
