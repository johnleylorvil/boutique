"""
Test complet de l'API FastAPI pour la gestion des ventes.
Tests des endpoints: Dashboard, Produits, Clients, Commandes, Paiements.
"""

import requests
import sys
import json
from datetime import datetime, date
from typing import Dict, Any, List

class SalesAPITester:
    def __init__(self, base_url="https://store-fastapi.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.created_resources = {
            'produits': [],
            'clients': [],
            'commandes': [],
            'paiements': []
        }

    def log_result(self, test_name: str, success: bool, details: str = ""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name}")
        else:
            self.failed_tests.append(f"{test_name}: {details}")
            print(f"❌ {test_name} - {details}")

    def make_request(self, method: str, endpoint: str, data: Dict = None, params: Dict = None) -> tuple:
        """Make HTTP request and return (success, response_data, status_code)"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=30)
            
            try:
                response_data = response.json()
            except:
                response_data = {"text": response.text}
            
            return response.status_code in [200, 201], response_data, response.status_code
            
        except Exception as e:
            return False, {"error": str(e)}, 0

    def test_health_check(self):
        """Test API health check"""
        success, data, status = self.make_request('GET', '')
        if success and data.get('message'):
            self.log_result("Health Check", True)
            return True
        else:
            self.log_result("Health Check", False, f"Status: {status}, Data: {data}")
            return False

    def test_dashboard_stats(self):
        """Test dashboard statistics endpoint"""
        success, data, status = self.make_request('GET', 'dashboard/stats')
        if success and isinstance(data, dict):
            required_fields = ['commandes_en_cours', 'total_dettes', 'total_ventes_jour', 'nombre_produits']
            has_all_fields = all(field in data for field in required_fields)
            if has_all_fields:
                self.log_result("Dashboard Stats", True)
                print(f"   📊 Stats: {data['commandes_en_cours']} commandes, {data['nombre_produits']} produits")
                return True
            else:
                self.log_result("Dashboard Stats", False, f"Missing fields in response: {data}")
                return False
        else:
            self.log_result("Dashboard Stats", False, f"Status: {status}, Data: {data}")
            return False

    def test_produits_crud(self):
        """Test complete CRUD operations for products"""
        print("\n🔍 Testing Products CRUD...")
        
        # 1. GET all products
        success, data, status = self.make_request('GET', 'produits')
        if success and isinstance(data, list):
            self.log_result("GET Products", True)
            initial_count = len(data)
            print(f"   📦 Found {initial_count} existing products")
        else:
            self.log_result("GET Products", False, f"Status: {status}")
            return False

        # 2. CREATE a new product
        test_product = {
            "nom": f"Produit Test {datetime.now().strftime('%H%M%S')}",
            "prix": 1500.0,
            "stock_dispo": 50,
            "description": "Produit créé pour les tests automatisés"
        }
        
        success, data, status = self.make_request('POST', 'produits', test_product)
        if success and data.get('id'):
            product_id = data['id']
            self.created_resources['produits'].append(product_id)
            self.log_result("CREATE Product", True)
            print(f"   ✨ Created product ID: {product_id}")
        else:
            self.log_result("CREATE Product", False, f"Status: {status}, Data: {data}")
            return False

        # 3. GET single product
        success, data, status = self.make_request('GET', f'produits/{product_id}')
        if success and data.get('id') == product_id:
            self.log_result("GET Single Product", True)
        else:
            self.log_result("GET Single Product", False, f"Status: {status}")
            return False

        # 4. UPDATE product
        update_data = {"prix": 2000.0, "stock_dispo": 75}
        success, data, status = self.make_request('PUT', f'produits/{product_id}', update_data)
        if success and data.get('prix') == 2000.0:
            self.log_result("UPDATE Product", True)
        else:
            self.log_result("UPDATE Product", False, f"Status: {status}, Data: {data}")
            return False

        # 5. DELETE product
        success, data, status = self.make_request('DELETE', f'produits/{product_id}')
        if success:
            self.log_result("DELETE Product", True)
            self.created_resources['produits'].remove(product_id)
        else:
            self.log_result("DELETE Product", False, f"Status: {status}")
            return False

        return True

    def test_clients_crud(self):
        """Test complete CRUD operations for clients"""
        print("\n🔍 Testing Clients CRUD...")
        
        # 1. GET all clients
        success, data, status = self.make_request('GET', 'clients')
        if success and isinstance(data, list):
            self.log_result("GET Clients", True)
            print(f"   👥 Found {len(data)} existing clients")
        else:
            self.log_result("GET Clients", False, f"Status: {status}")
            return False

        # 2. CREATE a new client
        test_client = {
            "nom": f"Client Test {datetime.now().strftime('%H%M%S')}",
            "prenom": "Prénom Test",
            "telephone": "+33123456789",
            "email": f"test{datetime.now().strftime('%H%M%S')}@example.com",
            "adresse": "123 Rue de Test, 75001 Paris"
        }
        
        success, data, status = self.make_request('POST', 'clients', test_client)
        if success and data.get('id'):
            client_id = data['id']
            self.created_resources['clients'].append(client_id)
            self.log_result("CREATE Client", True)
            print(f"   ✨ Created client ID: {client_id}")
        else:
            self.log_result("CREATE Client", False, f"Status: {status}, Data: {data}")
            return False

        # 3. GET single client with details
        success, data, status = self.make_request('GET', f'clients/{client_id}')
        if success and data.get('id') == client_id:
            self.log_result("GET Single Client", True)
            print(f"   💰 Client debt: {data.get('total_dette', 0)} FCFA")
        else:
            self.log_result("GET Single Client", False, f"Status: {status}")
            return False

        # 4. UPDATE client
        update_data = {"telephone": "+33987654321"}
        success, data, status = self.make_request('PUT', f'clients/{client_id}', update_data)
        if success and data.get('telephone') == "+33987654321":
            self.log_result("UPDATE Client", True)
        else:
            self.log_result("UPDATE Client", False, f"Status: {status}, Data: {data}")
            return False

        return True

    def test_commandes_workflow(self):
        """Test complete order workflow: create, view, add payment"""
        print("\n🔍 Testing Orders Workflow...")
        
        # First, ensure we have products and clients
        if not self.created_resources['clients']:
            print("   ⚠️  No test client available, creating one...")
            if not self.test_clients_crud():
                return False
        
        # Get available products
        success, products, status = self.make_request('GET', 'produits')
        if not success or not products:
            self.log_result("Orders Workflow - Get Products", False, "No products available")
            return False
        
        # Use first available product
        product = products[0]
        client_id = self.created_resources['clients'][0]
        
        # 1. CREATE a credit order
        test_order = {
            "type_commande": "CREDIT",
            "client_id": client_id,
            "lignes": [
                {
                    "produit_id": product['id'],
                    "qte_commande": 2,
                    "prix_unitaire": product['prix']
                }
            ],
            "description": "Commande de test automatisé",
            "etagere": "A1",
            "colonne": "3",
            "montant_initial_paye": 500.0,
            "mode_paiement_initial": "ESPECES"
        }
        
        success, data, status = self.make_request('POST', 'commandes', test_order)
        if success and data.get('id'):
            order_id = data['id']
            self.created_resources['commandes'].append(order_id)
            self.log_result("CREATE Credit Order", True)
            print(f"   ✨ Created order ID: {order_id}, Total: {data.get('total_commande', 0)} FCFA")
        else:
            self.log_result("CREATE Credit Order", False, f"Status: {status}, Data: {data}")
            return False

        # 2. GET order details
        success, data, status = self.make_request('GET', f'commandes/{order_id}')
        if success and data.get('id') == order_id:
            self.log_result("GET Order Details", True)
            print(f"   📋 Order has {len(data.get('lignes', []))} lines, {len(data.get('paiements', []))} payments")
            remaining_balance = data.get('solde', 0)
        else:
            self.log_result("GET Order Details", False, f"Status: {status}")
            return False

        # 3. ADD a payment
        if remaining_balance > 0:
            payment_data = {
                "montant": min(remaining_balance, 300.0),
                "mode_paiement": "CARTE",
                "libelle": "Paiement partiel test"
            }
            
            success, data, status = self.make_request('POST', f'commandes/{order_id}/paiements', payment_data)
            if success and data.get('id'):
                payment_id = data['id']
                self.created_resources['paiements'].append(payment_id)
                self.log_result("ADD Payment", True)
                print(f"   💳 Added payment: {payment_data['montant']} FCFA")
            else:
                self.log_result("ADD Payment", False, f"Status: {status}, Data: {data}")
                return False

        # 4. GET orders list with filters
        success, data, status = self.make_request('GET', 'commandes', params={'limit': 10})
        if success and isinstance(data, list):
            self.log_result("GET Orders List", True)
            print(f"   📋 Found {len(data)} orders")
        else:
            self.log_result("GET Orders List", False, f"Status: {status}")
            return False

        # 5. GET unpaid orders
        success, data, status = self.make_request('GET', 'commandes', params={'impayees_only': True})
        if success and isinstance(data, list):
            self.log_result("GET Unpaid Orders", True)
            print(f"   💸 Found {len(data)} unpaid orders")
        else:
            self.log_result("GET Unpaid Orders", False, f"Status: {status}")
            return False

        return True

    def test_cash_order(self):
        """Test cash order creation (no client required)"""
        print("\n🔍 Testing Cash Order...")
        
        # Get available products
        success, products, status = self.make_request('GET', 'produits')
        if not success or not products:
            self.log_result("Cash Order - Get Products", False, "No products available")
            return False
        
        product = products[0]
        
        # CREATE a cash order (no client)
        test_order = {
            "type_commande": "COMPTANT",
            "lignes": [
                {
                    "produit_id": product['id'],
                    "qte_commande": 1,
                    "prix_unitaire": product['prix']
                }
            ],
            "description": "Vente comptant test",
            "montant_initial_paye": product['prix'],  # Full payment
            "mode_paiement_initial": "ESPECES"
        }
        
        success, data, status = self.make_request('POST', 'commandes', test_order)
        if success and data.get('id'):
            order_id = data['id']
            self.created_resources['commandes'].append(order_id)
            self.log_result("CREATE Cash Order", True)
            print(f"   ✨ Created cash order ID: {order_id}, Solde: {data.get('solde', 0)} FCFA")
            return True
        else:
            self.log_result("CREATE Cash Order", False, f"Status: {status}, Data: {data}")
            return False

    def test_statuts(self):
        """Test order status endpoints"""
        success, data, status = self.make_request('GET', 'statuts')
        if success and isinstance(data, list) and len(data) > 0:
            self.log_result("GET Order Statuses", True)
            print(f"   📊 Found {len(data)} order statuses")
            return True
        else:
            self.log_result("GET Order Statuses", False, f"Status: {status}")
            return False

    def cleanup_test_data(self):
        """Clean up created test data"""
        print("\n🧹 Cleaning up test data...")
        
        # Delete test orders (this should be done first due to foreign key constraints)
        for order_id in self.created_resources['commandes']:
            success, _, _ = self.make_request('DELETE', f'commandes/{order_id}')
            if success:
                print(f"   🗑️  Deleted order {order_id}")
        
        # Delete test clients
        for client_id in self.created_resources['clients']:
            success, _, _ = self.make_request('DELETE', f'clients/{client_id}')
            if success:
                print(f"   🗑️  Deleted client {client_id}")
        
        # Delete test products
        for product_id in self.created_resources['produits']:
            success, _, _ = self.make_request('DELETE', f'produits/{product_id}')
            if success:
                print(f"   🗑️  Deleted product {product_id}")

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Sales Management API Tests")
        print(f"🌐 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Core API tests
        if not self.test_health_check():
            print("❌ Health check failed - stopping tests")
            return False
        
        self.test_dashboard_stats()
        self.test_produits_crud()
        self.test_clients_crud()
        self.test_commandes_workflow()
        self.test_cash_order()
        self.test_statuts()
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for failure in self.failed_tests:
                print(f"   • {failure}")
        
        # Cleanup
        self.cleanup_test_data()
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"\n🎯 Success Rate: {success_rate:.1f}%")
        
        return success_rate >= 80  # Consider 80%+ as successful

def main():
    """Main test execution"""
    tester = SalesAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())