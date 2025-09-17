from enum import Enum


class ChatEventType(str, Enum):
    NEW_MESSAGES = "newMessages"
    DELETE_MESSAGES = "deleteMessages"
