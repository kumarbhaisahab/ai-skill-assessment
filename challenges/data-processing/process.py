import json
from datetime import datetime

# Sample sales data
sales_data = [
    {"id": 1, "product": "Laptop", "category": "Electronics", "price": 999.99, "quantity": 2, "date": "2024-01-15"},
    {"id": 2, "product": "Mouse", "category": "Electronics", "price": 29.99, "quantity": 10, "date": "2024-01-16"},
    {"id": 3, "product": "Desk Chair", "category": "Furniture", "price": 249.99, "quantity": 3, "date": "2024-01-17"},
    {"id": 4, "product": "Keyboard", "category": "Electronics", "price": 79.99, "quantity": 5, "date": "2024-02-01"},
    {"id": 5, "product": "Monitor", "category": "Electronics", "price": 399.99, "quantity": 2, "date": "2024-02-10"},
    {"id": 6, "product": "Bookshelf", "category": "Furniture", "price": 149.99, "quantity": 1, "date": "2024-02-15"},
    {"id": 7, "product": "Webcam", "category": "Electronics", "price": 69.99, "quantity": 8, "date": "2024-03-01"},
    {"id": 8, "product": "Standing Desk", "category": "Furniture", "price": 599.99, "quantity": 1, "date": "2024-03-05"},
]

def filter_by_category(data, category):
    """Filter sales data by category"""
    # TODO: Implement
    pass

def calculate_total_revenue(data):
    """Calculate total revenue (price * quantity) for all items"""
    # TODO: Implement
    pass

def get_category_summary(data):
    """Return a dict with category as key and total revenue as value"""
    # TODO: Implement
    pass

def get_top_products(data, n=3):
    """Return top N products by revenue"""
    # TODO: Implement
    pass

def get_monthly_breakdown(data):
    """Return revenue breakdown by month (YYYY-MM format)"""
    # TODO: Implement
    pass

def main():
    print("=== Sales Data Analysis ===\n")

    electronics = filter_by_category(sales_data, "Electronics")
    print(f"Electronics items: {len(electronics) if electronics else 0}")

    total = calculate_total_revenue(sales_data)
    print(f"Total Revenue: ${total if total else 0:.2f}")

    summary = get_category_summary(sales_data)
    print(f"\nCategory Summary:")
    if summary:
        for cat, rev in summary.items():
            print(f"  {cat}: ${rev:.2f}")

    top = get_top_products(sales_data)
    print(f"\nTop 3 Products by Revenue:")
    if top:
        for p in top:
            print(f"  {p['product']}: ${p['revenue']:.2f}")

    monthly = get_monthly_breakdown(sales_data)
    print(f"\nMonthly Breakdown:")
    if monthly:
        for month, rev in sorted(monthly.items()):
            print(f"  {month}: ${rev:.2f}")

    # Write results to file
    results = {
        "total_revenue": total,
        "category_summary": summary,
        "top_products": top,
        "monthly_breakdown": monthly,
    }
    with open("results.json", "w") as f:
        json.dump(results, f, indent=2, default=str)
    print("\nResults written to results.json")

if __name__ == "__main__":
    main()
