namespace Kakeibo.Infrastructure.Services;

public static class CategoryRules
{
    public const string Uncategorized = "Uncategorized";
    public const string Income = "Income";
    public const string Transfer = "Transfer";

    private static readonly (string Pattern, string Category)[] Rules =
    {
        // Groceries (NZ supermarkets)
        ("COUNTDOWN", "Groceries"),
        ("WOOLWORTHS", "Groceries"),
        ("PAK N SAVE", "Groceries"),
        ("PAK'N SAVE", "Groceries"),
        ("PAKNSAVE", "Groceries"),
        ("NEW WORLD", "Groceries"),
        ("FRESH CHOICE", "Groceries"),
        ("FOUR SQUARE", "Groceries"),
        ("SUPER VALUE", "Groceries"),

        // Petrol
        ("Z ENERGY", "Petrol"),
        ("BP CONNECT", "Petrol"),
        ("BP 2GO", "Petrol"),
        ("MOBIL", "Petrol"),
        ("CALTEX", "Petrol"),
        ("GULL", "Petrol"),
        ("WAITOMO", "Petrol"),
        ("NPD ", "Petrol"),
        ("U-GO", "Petrol"),

        // Dining / takeaway
        ("MCDONALD", "Eating Out"),
        ("KFC", "Eating Out"),
        ("BURGER KING", "Eating Out"),
        ("BURGERFUEL", "Eating Out"),
        ("MY KITCHEN", "Eating Out"),
        ("YOGOST", "Eating Out"),
        ("HANSAN", "Eating Out"),
        ("ST PIERRE", "Eating Out"),
        ("BIANG BIANG", "Eating Out"),
        ("MASTER PIG", "Eating Out"),
        ("AJISEN", "Eating Out"),
        ("KEBAB", "Eating Out"),
        ("ALIF BY SENSATIONAL", "Eating Out"),
        ("WENDYS", "Eating Out"),
        ("SUBWAY", "Eating Out"),
        ("DOMINOS", "Eating Out"),
        ("PIZZA HUT", "Eating Out"),
        ("HELL PIZZA", "Eating Out"),
        ("NANDO", "Eating Out"),
        ("UBER EATS", "Eating Out"),
        ("DOORDASH", "Eating Out"),
        ("DELIVEREASY", "Eating Out"),
        ("MENULOG", "Eating Out"),
        ("STARBUCKS", "Coffee & Drinks"),
        ("GLORIA JEANS", "Coffee & Drinks"),
        ("CAFE", "Coffee & Drinks"),
        ("COFFEE", "Coffee & Drinks"),
        ("BOBA", "Coffee & Drinks"),
        ("BUBBLE TEA", "Coffee & Drinks"),
        ("GONG CHA", "Coffee & Drinks"),
        ("MOMOTEA", "Coffee & Drinks"),
        ("MOMO TEA", "Coffee & Drinks"),
        ("COCO FRESH", "Coffee & Drinks"),
        ("BOOST JUICE", "Coffee & Drinks"),
        ("TANK JUICE", "Coffee & Drinks"),
        ("JUICE BAR", "Coffee & Drinks"),
        ("SMOOTHIE", "Coffee & Drinks"),
        ("TAKEAWAY", "Eating Out"),
        ("TAKEAWAYS", "Eating Out"),
        ("TAKE AWAY", "Eating Out"),

        // Transport
        ("UBER", "Transport"),
        ("OLA ", "Transport"),
        ("ZOOMY", "Transport"),
        ("AT HOP", "Transport"),
        ("METLINK", "Transport"),
        ("SNAPPER", "Transport"),

        // Vehicle (ownership costs — rego, WOF, servicing, repairs, tyres)
        ("NZTA", "Vehicle"),
        ("NZ TRANSPORT", "Vehicle"),
        ("WAKA KOTAHI", "Vehicle"),
        ("VTNZ", "Vehicle"),
        ("AA AUTO", "Vehicle"),
        ("AA VEHICLE", "Vehicle"),
        ("BRIDGESTONE", "Vehicle"),
        ("BEAUREPAIRES", "Vehicle"),
        ("TONYS TYRE", "Vehicle"),
        ("TONY'S TYRE", "Vehicle"),
        ("FIRESTONE", "Vehicle"),
        ("GOODYEAR", "Vehicle"),
        ("RUC ", "Vehicle"),
        ("ROAD USER CHARG", "Vehicle"),
        ("PANEL BEATER", "Vehicle"),
        ("AUTO REPAIR", "Vehicle"),
        ("MECHANIC", "Vehicle"),
        ("CAR WASH", "Vehicle"),
        ("CARWASH", "Vehicle"),

        // Travel (flights, inter-island, accommodation, bookings, car rental)
        ("AIR NZ", "Travel"),
        ("AIR NEW ZEALAND", "Travel"),
        ("JETSTAR", "Travel"),
        ("BLUEBRIDGE", "Travel"),
        ("INTERISLANDER", "Travel"),
        ("AIRBNB", "Travel"),
        ("AIR BNB", "Travel"),
        ("BOOKING.COM", "Travel"),
        ("EXPEDIA", "Travel"),
        ("AGODA", "Travel"),
        ("TRIVAGO", "Travel"),
        ("HOTELS.COM", "Travel"),
        ("HILTON", "Travel"),
        ("MARRIOTT", "Travel"),
        ("HYATT", "Travel"),
        ("IHG", "Travel"),
        ("ACCOR", "Travel"),
        ("RYDGES", "Travel"),
        ("SCENIC HOTEL", "Travel"),
        ("HOTEL GRAND CHANCELLOR", "Travel"),
        ("RAMADA", "Travel"),
        ("WYNDHAM", "Travel"),
        ("NOVOTEL", "Travel"),
        ("IBIS", "Travel"),
        ("MERCURE", "Travel"),
        ("SOFITEL", "Travel"),
        ("HOLIDAY INN", "Travel"),
        ("CROWNE PLAZA", "Travel"),
        ("HERTZ", "Travel"),
        ("AVIS", "Travel"),
        ("BUDGET RENT", "Travel"),
        ("EUROPCAR", "Travel"),
        ("THRIFTY", "Travel"),
        ("JUCY", "Travel"),
        ("FLYAWAY", "Travel"),
        ("AIRALO", "Travel"),

        // Utilities / telco
        ("GENESIS", "Utilities"),
        ("MERCURY", "Utilities"),
        ("CONTACT ENERGY", "Utilities"),
        ("POWERSHOP", "Utilities"),
        ("MERIDIAN", "Utilities"),
        ("ELECTRIC KIWI", "Utilities"),
        ("FRANK ENERGY", "Utilities"),
        ("VODAFONE", "Utilities"),
        ("SPARK", "Utilities"),
        ("2DEGREES", "Utilities"),
        ("SKINNY", "Utilities"),
        ("ONE NZ", "Utilities"),

        // Subscriptions (recurring streaming / cloud / membership)
        ("NETFLIX", "Subscription"),
        ("SPOTIFY", "Subscription"),
        ("APPLE.COM", "Subscription"),
        ("DISNEY", "Subscription"),
        ("AMAZON PRIME", "Subscription"),
        ("PRIME VIDEO", "Subscription"),
        ("YOUTUBE", "Subscription"),
        ("PATREON", "Subscription"),
        ("EXPRESSVPN", "Subscription"),
        ("EXPRESS VPN", "Subscription"),
        ("NORDVPN", "Subscription"),
        ("NORD VPN", "Subscription"),

        // Entertainment (one-off fun: cinema, events, games)
        ("HOYTS", "Entertainment"),
        ("EVENT CINEMAS", "Entertainment"),
        ("TICKETMASTER", "Entertainment"),
        ("STEAM", "Entertainment"),

        // Shopping (general / mixed retailers)
        ("THE WAREHOUS", "Shopping"), // ANZ truncates "The Warehouse" mid-word
        ("KMART", "Shopping"),
        ("FARMERS", "Shopping"),
        ("HARVEY NORMAN", "Shopping"),
        ("MIGHTY APE", "Shopping"),
        ("TRADE ME", "Shopping"),
        ("AMAZON", "Shopping"),
        ("IKEA", "Shopping"),
        ("BRISCOES", "Shopping"),
        ("LOOK SHARP", "Shopping"),
        ("DAISO", "Shopping"),
        ("$2 SHOP", "Shopping"),
        ("TWO DOLLAR SHOP", "Shopping"),
        ("DOLLAR SHOP", "Shopping"),

        // Household (home goods, furniture, hardware)
        ("SPOTLIGHT", "Household"),
        ("FREEDOM FURN", "Household"),
        ("EARLY SETTLER", "Household"),
        ("NOOD", "Household"),
        ("TARGET FURN", "Household"),
        ("SMITH & CAUGH", "Household"),
        ("BUNNINGS", "Household"),
        ("MITRE 10", "Household"),
        ("PLACEMAKERS", "Household"),
        ("RESENE", "Household"),
        ("MICO", "Household"),

        // Clothing
        ("GLASSONS", "Clothing"),
        ("HALLENSTEIN", "Clothing"),
        ("COUNTRY ROAD", "Clothing"),
        ("BARKERS", "Clothing"),
        ("POSTIE", "Clothing"),
        ("KATHMANDU", "Clothing"),
        ("MACPAC", "Clothing"),
        ("JUST JEANS", "Clothing"),
        ("COTTON ON", "Clothing"),
        ("REBEL SPORT", "Clothing"),
        ("H&M", "Clothing"),
        ("UNIQLO", "Clothing"),
        ("ZARA", "Clothing"),
        ("CALVIN KLEIN", "Clothing"),
        ("ADIDAS", "Clothing"),
        ("NIKE", "Clothing"),
        ("PUMA", "Clothing"),
        ("CONNOR", "Clothing"),
        ("TAROCASH", "Clothing"),
        ("JOHNNY BIGG", "Clothing"),
        ("HUFFER", "Clothing"),

        // Electronics
        ("NOEL LEEMING", "Electronics & Appliances"),
        ("PB TECH", "Electronics & Appliances"),

        // Health
        ("UNICHEM", "Health"),
        ("LIFE PHARMACY", "Health"),
        ("CHEMIST WARE", "Health"), // ANZ truncates "Chemist Warehouse"

        // Personal Care (NZ salons / barbers)
        ("JUST CUTS", "Personal Care"),
        ("RODNEY WAYNE", "Personal Care"),
        ("SERVILLES", "Personal Care"),
        ("JACK RUSSELL", "Personal Care"),
        ("LOOKSMART", "Personal Care"),

        // Fitness
        ("LES MILLS", "Fitness"),
        ("CITY FITNESS", "Fitness"),
        ("SNAP FITNESS", "Fitness"),
        ("ANYTIME FITNESS", "Fitness"),
        ("CROSSFIT", "Fitness"),
        ("JETTS", "Fitness"),
        ("CONFIGURE EXPRESS", "Fitness"),
        ("F45", "Fitness"),
        ("YMCA", "Fitness"),
        ("BADMINTON", "Fitness"),
        ("SQUASH", "Fitness"),
        ("TENNIS", "Fitness"),
        ("RECREATION CENTRE", "Fitness"),
        ("LEISURE CENTRE", "Fitness"),
        ("SWIMMING POOL", "Fitness"),

        // Insurance (NZ)
        ("AA INSURANCE", "Insurance"),
        ("AMI INSURA", "Insurance"), // ANZ truncates "AMI Insurance"
        ("TOWER INSURA", "Insurance"), // ANZ truncates "Tower Insurance"
        ("STATE INSURA", "Insurance"), // ANZ truncates "State Insurance"
        ("VERO", "Insurance"),
        ("SOUTHERN CROSS", "Insurance"),
        ("NIB", "Insurance"),
        ("PARTNERS LIFE", "Insurance"),
        ("FIDELITY LIFE", "Insurance"),
        ("ASTERON", "Insurance"),
        ("CIGNA", "Insurance"),
        ("ACCURO", "Insurance"),
        ("MAS INSURANCE", "Insurance"),
        ("ALLIANZ", "Insurance"),
        ("IAG", "Insurance"),
        ("QBE", "Insurance"),

        // Income / internal
        ("SALARY", Income),
        ("PAYROLL", Income),
        ("WAGES", Income),
        ("INTEREST", Income),

        // Transfers (moving money between own accounts / currencies)
        ("WISE", Transfer),
        ("TRANSFERWISE", Transfer),
        ("TRANSFER", Transfer),

        // Fees
        ("ANZ FEE", "Bank Fees"),
        ("ACCOUNT FEE", "Bank Fees"),
        ("TRANSACTION FEE", "Bank Fees"),

        // Donations / charity
        ("DONATION", "Donations"),
        ("CHARITY", "Donations"),
        ("RED CROSS", "Donations"),
        ("WORLD VISION", "Donations"),
        ("SALVATION ARMY", "Donations"),
        ("OXFAM", "Donations"),
        ("SPCA", "Donations"),
        ("SOKA GAKKAI", "Donations"),
    };

    public static IReadOnlyCollection<string> HardcodedCategories { get; } =
        Rules.Select(r => r.Category).Append(Income).Distinct().ToArray();

    public static string Categorize(string? description, decimal amount)
    {
        if (!string.IsNullOrWhiteSpace(description))
        {
            foreach (var rule in Rules)
            {
                if (description.Contains(rule.Pattern, StringComparison.OrdinalIgnoreCase))
                    return rule.Category;
            }
        }

        if (amount > 0) return Income;
        return Uncategorized;
    }
}
