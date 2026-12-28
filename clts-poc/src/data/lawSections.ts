// Law sections often used in child labour cases, offered as one-tap choices. The officer can type any other.
// They are stored as one text with a comma between them.

export interface CommonSection {
  section: string
  about: string
  aboutHi: string
}

export const COMMON_PENAL: CommonSection[] = [
  { section: 'BNS 143', about: 'Trafficking', aboutHi: 'मानव तस्करी' },
  { section: 'BNS 146', about: 'Compulsory labour', aboutHi: 'अवैध बलात् श्रम' },
  { section: 'IPC 370', about: 'Trafficking', aboutHi: 'मानव तस्करी' },
  { section: 'BNS 127', about: 'Wrongful confinement', aboutHi: 'अवैध परिरोध' },
  { section: 'IPC 374', about: 'Compulsory labour', aboutHi: 'अवैध बलात् श्रम' },
]

export const COMMON_OTHER: CommonSection[] = [
  { section: 'JJ Act 75', about: 'Cruelty to a child', aboutHi: 'बालक के प्रति क्रूरता' },
  { section: 'JJ Act 79', about: 'Exploitation of a child employee', aboutHi: 'बाल कर्मचारी का शोषण' },
  { section: 'Child Labour Act 14', about: 'Employing a child', aboutHi: 'बालक के नियोजन पर दंड' },
  { section: 'Bonded Labour Act 16', about: 'Bonded labour', aboutHi: 'बंधुआ श्रम कराना' },
]

export function splitSections(value: string) {
  return value.split(/[,;\n]/).map((item) => item.trim().replace(/\s+/g, ' ')).filter(Boolean)
}

/** Each section once, whatever its capital letters. */
export function joinSections(items: string[]) {
  return items.filter((item, index) => items.findIndex((other) => other.toLowerCase() === item.toLowerCase()) === index).join(', ')
}
