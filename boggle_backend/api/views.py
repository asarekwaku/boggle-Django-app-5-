from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.contrib.auth import authenticate, login
from django.contrib.auth.models import User
from .models import Games, Leaderboard
from .serializers import GamesSerializer, LeaderboardSerializer, UserSerializer
from random import randrange
from .randomGen import *
from .readJSONFile import *
from .boggle_solver import *
from django.contrib.staticfiles import finders
from datetime import datetime
import json

# Authentication endpoints
@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    username = request.data.get('username')
    password = request.data.get('password')
    email = request.data.get('email', '')
    
    if User.objects.filter(username=username).exists():
        return Response({'error': 'Username already exists'}, status=status.HTTP_400_BAD_REQUEST)
    
    user = User.objects.create_user(username=username, password=password, email=email)
    return Response({'message': 'User created successfully', 'user_id': user.id}, status=status.HTTP_201_CREATED)

@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    username = request.data.get('username')
    password = request.data.get('password')
    
    user = authenticate(request, username=username, password=password)
    if user is not None:
        login(request, user)
        return Response({'message': 'Login successful', 'user_id': user.id, 'username': user.username}, status=status.HTTP_200_OK)
    return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

@api_view(['GET'])
def get_current_user(request):
    if request.user.is_authenticated:
        serializer = UserSerializer(request.user)
        return Response(serializer.data)
    return Response({'error': 'Not authenticated'}, status=status.HTTP_401_UNAUTHORIZED)

# Game endpoints
@api_view(['GET', 'DELETE'])
def get_game(request, pk):
    try:
        game = Games.objects.get(pk=pk)
    except Games.DoesNotExist:
        return Response(status=status.HTTP_404_NOT_FOUND)
    
    if request.method == 'GET':
        serializer = GamesSerializer(game)
        return Response(serializer.data)
    elif request.method == 'DELETE':
        game.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

@api_view(['GET'])
def get_games(request):
    games = Games.objects.all()
    if request.user.is_authenticated:
        # Optionally filter by user
        user_games = request.GET.get('user_only', 'false')
        if user_games.lower() == 'true':
            games = games.filter(user=request.user)
    serializer = GamesSerializer(games, many=True)
    return Response(serializer.data)

@api_view(['GET'])
def create_game(request, size):
    if((size <= 10) and (size >= 3)):
        g = random_grid(size)
        now = datetime.now()
        name = f'Rand{size}Grid:{now.strftime("%Y-%m-%d %H:%M:%S")}'
        
        # Find the absolute path of the static JSON file
        file_path = finders.find("data/full-wordlist.json")
        dictionary = read_json_to_list(file_path)    
        
        mygame = Boggle(g, dictionary)
        fwords = mygame.getSolution()
        
        game_data = {
            "name": name,
            "size": size, 
            "grid": json.dumps(g), 
            "foundwords": json.dumps(fwords)
        }
        
        serializer = GamesSerializer(data=game_data)
        if serializer.is_valid():
            game = serializer.save(user=request.user if request.user.is_authenticated else None)
            return Response(GamesSerializer(game).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    return Response({'error': 'Size must be between 3 and 10'}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def save_game(request):
    if not request.user.is_authenticated:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    name = request.data.get('name')
    grid = request.data.get('grid')
    size = request.data.get('size')
    foundwords = request.data.get('foundwords', [])
    
    if not name or not grid or not size:
        return Response({'error': 'Missing required fields'}, status=status.HTTP_400_BAD_REQUEST)
    
    game_data = {
        "name": name,
        "size": size,
        "grid": json.dumps(grid) if isinstance(grid, list) else grid,
        "foundwords": json.dumps(foundwords) if isinstance(foundwords, list) else foundwords,
    }
    
    serializer = GamesSerializer(data=game_data)
    if serializer.is_valid():
        game = serializer.save(user=request.user)
        return Response(GamesSerializer(game).data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

# Leaderboard endpoints
@api_view(['POST'])
def submit_score(request):
    if not request.user.is_authenticated:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    game_id = request.data.get('game_id')
    score = request.data.get('score', 0)
    words_found = request.data.get('words_found', 0)
    
    try:
        game = Games.objects.get(pk=game_id)
    except Games.DoesNotExist:
        return Response({'error': 'Game not found'}, status=status.HTTP_404_NOT_FOUND)
    
    leaderboard_data = {
        "game": game_id,
        "score": score,
        "words_found": words_found
    }
    
    serializer = LeaderboardSerializer(data=leaderboard_data)
    if serializer.is_valid():
        entry = serializer.save(user=request.user)
        return Response(LeaderboardSerializer(entry).data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
def get_leaderboard(request):
    limit = int(request.GET.get('limit', 10))
    leaderboard = Leaderboard.objects.all()[:limit]
    serializer = LeaderboardSerializer(leaderboard, many=True)
    return Response(serializer.data)
