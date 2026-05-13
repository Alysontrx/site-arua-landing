import requests
import json

url = "https://prioqxjtsprdgwzzlpll.supabase.co/rest/v1/User"
headers = {
    "apikey": "sb_publishable_Ukrv2hG8GP8iy1gU_pVlRg_keNnYDne",
    "Authorization": "Bearer sb_publishable_Ukrv2hG8GP8iy1gU_pVlRg_keNnYDne",
    "Content-Type": "application/json",
    "Prefer": "return=minimal"
}

data = [
    {"name": "Barbeiro Teste Aruja 1", "email": "barbeiro1.aruja@teste.com", "password": "123456", "role": "BARBER", "branchId": "aruja-id", "commissionRate": 50},
    {"name": "Barbeiro Teste Aruja 2", "email": "barbeiro2.aruja@teste.com", "password": "123456", "role": "BARBER", "branchId": "aruja-id", "commissionRate": 50},
    {"name": "Barbeiro Teste Mogi 1", "email": "barbeiro1.mogi@teste.com", "password": "123456", "role": "BARBER", "branchId": "mogi-id", "commissionRate": 50},
    {"name": "Barbeiro Teste Mogi 2", "email": "barbeiro2.mogi@teste.com", "password": "123456", "role": "BARBER", "branchId": "mogi-id", "commissionRate": 50}
]

response = requests.post(url, headers=headers, data=json.dumps(data))
print(f"Status Code: {response.status_code}")
print(f"Response: {response.text}")
